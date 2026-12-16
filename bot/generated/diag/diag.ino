#include <Arduino.h>
#include <stdint.h>
#include <math.h>
#include <util/atomic.h>
#include <PinChangeInt.h>
#include <PinChangeIntConfig.h>
#include <EEPROM.h>
#ifndef _NAMIKI_MOTOR
#define _NAMIKI_MOTOR
#endif
#include <fuzzy_table.h>
#include <PID_Beta6.h>
#include <MotorWheel.h>
#include <Omni4WD.h>

// Brochage du sketch RB0021_Omni4WD_PID.ino fourni dans le TP.
irqISR(irq1, isr1);
MotorWheel wheel1(3, 2, 4, 5, &irq1, 80, 188);
irqISR(irq2, isr2);
MotorWheel wheel2(11, 12, 14, 15, &irq2, 80, 188);
irqISR(irq3, isr3);
MotorWheel wheel3(9, 8, 16, 17, &irq3, 80, 188);
irqISR(irq4, isr4);
MotorWheel wheel4(10, 7, 18, 19, &irq4, 80, 188);
Omni4WD Omni(&wheel1, &wheel2, &wheel3, &wheel4);

MotorWheel* const sbot_wheels[] = {&wheel1, &wheel2, &wheel3, &wheel4};
const uint8_t sbot_pwm_pins[] = {3, 11, 9, 10};
const uint8_t sbot_dir_pins[] = {2, 12, 8, 7};

enum SbotDirection {
    SBOT_FORWARD, SBOT_BACK, SBOT_LEFT, SBOT_RIGHT,
    SBOT_FORWARD_LEFT, SBOT_FORWARD_RIGHT,
    SBOT_BACK_LEFT, SBOT_BACK_RIGHT
};

// Limites provisoires de diagnostic, a valider sur le robot reel.
const int32_t SBOT_MAX_TEST_SPEED = 50;
const uint8_t SBOT_MAX_PWM = 64;
const unsigned long SBOT_MAX_ACTION_MS = 10000UL;
const unsigned long SBOT_SAMPLE_MS = 50UL;
const unsigned long SBOT_STALL_MS = 500UL;
const uint8_t SBOT_STALL_PWM = 20;
const uint8_t SBOT_CPR = 4;  // hypothese moteurs Namiki de l'exemple
int64_t sbot_requested_speed = 30;
bool sbot_armed = false;
bool sbot_fault = false;

// Prototypes explicites : evite les erreurs du preprocesseur Arduino.
void sbot_pwm_off(uint8_t i);
void sbot_stop();
void sbot_fail(const __FlashStringHelper* message);
void sbot_init_robot();
bool sbot_wait_for_start();
bool sbot_poll_stop();
int32_t front_distance();
void sbot_set_speed(int64_t speedMMPS);
bool sbot_speed_ok();
bool sbot_duration_ok(float ms);
long sbot_read_pulses(uint8_t i);
void sbot_wait_motion(unsigned long duration);
void sbot_move(SbotDirection direction, int32_t distanceMM);
void sbot_turn(float degrees);

void sbot_pwm_off(uint8_t i) {
    // Meme arret direct que dans le sketch de diagnostic qui fonctionne.
    digitalWrite(sbot_pwm_pins[i], LOW);
    pinMode(sbot_pwm_pins[i], OUTPUT);
    analogWrite(sbot_pwm_pins[i], 0);
}

void sbot_stop() {
    // Couper les quatre sorties AVANT toute autre operation.
    // Ne jamais modifier les broches de direction pendant l'arret.
    for (uint8_t i = 0; i < 4; ++i) sbot_pwm_off(i);
    for (uint8_t i = 0; i < 4; ++i) {
        sbot_wheels[i]->PIDSetSpeedRPMDesired(0);
    }
}

void sbot_fail(const __FlashStringHelper* message) {
    sbot_stop();
    sbot_armed = false;
    if (!sbot_fault) Serial.println(message);
    sbot_fault = true; // verrouille les prochains mouvements jusqu'au reset
}

void sbot_init_robot() {
    sbot_stop();
    sbot_armed = false;
    // Ne pas modifier TCCR0B, qui controle millis()/delay().
#if defined(TCCR1B) && defined(TCCR2B)
    TCCR1B = (TCCR1B & 0xF8) | 0x01;
    TCCR2B = (TCCR2B & 0xF8) | 0x01;
#endif
    // Les objets MotorWheel conservent les consignes et les encodeurs.
    // On n'active PAS le PID historique : sa commande PWM est accumulee.
    // Les ISR irqISR du header sont compilees avec _NAMIKI_MOTOR.
    // Attachement explicite CHANGE, sans dependance au TRIGGER de MotorWheel.cpp.
    PCattachInterrupt(4, isr1, CHANGE);
    PCattachInterrupt(14, isr2, CHANGE);
    PCattachInterrupt(16, isr3, CHANGE);
    PCattachInterrupt(18, isr4, CHANGE);
    sbot_stop();
    Serial.println(F("Sbot: moteurs arretes"));
}

bool sbot_wait_for_start() {
    if (sbot_fault) return false;
    sbot_stop();
    Serial.println(F("Sbot: envoyer g pour demarrer, s pour arreter"));
    while (!sbot_fault) {
        if (Serial.available()) {
            const int c = Serial.read();
            if (c == 's' || c == 'S') {
                sbot_fail(F("Sbot: arret demande"));
                return false;
            }
            if (c == 'g' || c == 'G') {
                sbot_armed = true;
                Serial.println(F("Sbot: programme autorise"));
                return true;
            }
        }
        delay(10);
    }
    return false;
}

bool sbot_poll_stop() {
    while (Serial.available()) {
        const int c = Serial.read();
        if (c == 's' || c == 'S') {
            sbot_fail(F("Sbot: arret demande"));
            return false;
        }
    }
    return sbot_armed && !sbot_fault;
}

int32_t front_distance() {
    // A4/A5 sont les encodeurs de wheel4 dans le brochage fourni.
    // Pas de Wire.begin() : le capteur I2C est indisponible sur ce brochage.
    // Un programme qui demande le capteur ne doit pas poursuivre ses mouvements.
    sbot_fail(F("Sbot: capteur I2C indisponible (A4/A5)"));
    return -1;
}

void sbot_set_speed(int64_t speedMMPS) {
    if (speedMMPS < 0 || speedMMPS > SBOT_MAX_TEST_SPEED) {
        sbot_requested_speed = 0;
        sbot_fail(F("Sbot: vitesse hors limite de diagnostic"));
        return;
    }
    sbot_requested_speed = speedMMPS;
    if (speedMMPS == 0) sbot_stop();
}

bool sbot_speed_ok() {
    if (!sbot_poll_stop()) {
        sbot_stop();
        return false;
    }
    if (sbot_requested_speed <= 0 ||
        sbot_requested_speed > SBOT_MAX_TEST_SPEED) {
        sbot_fail(F("Sbot: vitesse invalide"));
        return false;
    }
    return true;
}

bool sbot_duration_ok(float ms) {
    if (!isfinite(ms) || ms < 0 || ms > SBOT_MAX_ACTION_MS) {
        sbot_fail(F("Sbot: duree hors limite de diagnostic"));
        return false;
    }
    return true;
}

long sbot_read_pulses(uint8_t i) {
    long value;
    // Les compteurs ISR sont sur 32 bits ; l'AVR est sur 8 bits.
    ATOMIC_BLOCK(ATOMIC_RESTORESTATE) {
        value = sbot_wheels[i]->isr->pulses;
    }
    return value;
}

void sbot_wait_motion(unsigned long duration) {
    if (!sbot_poll_stop() || duration == 0 || duration > SBOT_MAX_ACTION_MS) {
        sbot_stop();
        return;
    }
    // Omni4WD a deja calcule les consignes RPM et les directions des roues.
    // Commande directe limitee, independante du PID_Beta6 historique.
    uint16_t target[4];
    bool direction[4];
    uint8_t pwm[4] = {0, 0, 0, 0};
    long previous[4];
    unsigned long lastPulse[4];
    unsigned long start = millis();
    for (uint8_t i = 0; i < 4; ++i) {
        sbot_pwm_off(i);
        target[i] = sbot_wheels[i]->PIDGetSpeedRPMDesired();
        direction[i] = sbot_wheels[i]->getDesiredDir();
        if (target[i] != 0) {
            // Changer le sens uniquement lorsque le PWM est nul.
            pinMode(sbot_dir_pins[i], OUTPUT);
            digitalWrite(sbot_dir_pins[i], direction[i]);
        }
        previous[i] = sbot_read_pulses(i);
        lastPulse[i] = start;
    }
    unsigned long last = start;
    while (millis() - start < duration) {
        if (!sbot_poll_stop()) { sbot_stop(); return; }
        const unsigned long now = millis();
        const unsigned long dt = now - last;
        if (dt < SBOT_SAMPLE_MS) { delay(1); continue; }
        last = now;
        for (uint8_t i = 0; i < 4; ++i) {
            if (target[i] == 0) { sbot_pwm_off(i); continue; }
            const long count = sbot_read_pulses(i);
            const long delta = (long)((uint32_t)count - (uint32_t)previous[i]);
            previous[i] = count;
            if (delta != 0) lastPulse[i] = now;
            const float signedRPM = (float)delta * 60000.0f / (SBOT_CPR * (float)dt);
            const float measured = direction[i] == DIR_ADVANCE ? signedRPM : -signedRPM;
            // Un petit retour inverse peut etre de l'inertie. Un retour inverse
            // important, une survitesse ou une absence de retour est un defaut.
            if (measured < -300.0f || measured > 2.0f * target[i] + 300.0f ||
                (pwm[i] >= SBOT_STALL_PWM && now - lastPulse[i] >= SBOT_STALL_MS)) {
                sbot_stop();
                Serial.print(F("Sbot: defaut encodeur/vitesse roue "));
                Serial.println(i + 1);
                sbot_fail(F("Sbot: mouvement verrouille"));
                return;
            }
            // Ajustement incremental simple (pas un PID calibre).
            float correction = ((float)target[i] - measured) / 100.0f;
            if (correction > 4.0f) correction = 4.0f;
            if (correction < -4.0f) correction = -4.0f;
            int next = (int)pwm[i] + (int)round(correction);
            if (next < 0) next = 0;
            if (next > SBOT_MAX_PWM) next = SBOT_MAX_PWM;
            pwm[i] = (uint8_t)next;
            analogWrite(sbot_pwm_pins[i], pwm[i]);
        }
    }
    sbot_stop();
}

void sbot_move(SbotDirection direction, int32_t distanceMM) {
    sbot_stop();
    if (distanceMM == 0) return;
    if (distanceMM < 0) { sbot_fail(F("Sbot: distance negative")); return; }
    if (!sbot_speed_ok()) return;
    const int speed = (int)sbot_requested_speed;
    const float ms = 1000.0f * distanceMM / speed;
    if (!sbot_duration_ok(ms)) return;
    switch (direction) {
        case SBOT_FORWARD:       Omni.setCarAdvance(speed); break;
        case SBOT_BACK:          Omni.setCarBackoff(speed); break;
        case SBOT_LEFT:          Omni.setCarLeft(speed); break;
        case SBOT_RIGHT:         Omni.setCarRight(speed); break;
        case SBOT_FORWARD_LEFT:  Omni.setCarUpperLeft(speed); break;
        case SBOT_FORWARD_RIGHT: Omni.setCarUpperRight(speed); break;
        case SBOT_BACK_LEFT:     Omni.setCarLowerLeft(speed); break;
        case SBOT_BACK_RIGHT:    Omni.setCarLowerRight(speed); break;
        default: sbot_fail(F("Sbot: direction invalide")); return;
    }
    Serial.println(F("Sbot: deplacement"));
    sbot_wait_motion((unsigned long)ceil(ms));
    if (!sbot_fault) Serial.println(F("Sbot: arret"));
}

void sbot_turn(float degrees) {
    sbot_stop();
    if (degrees == 0) return;
    if (!sbot_speed_ok()) return;
    // Convention Sbot : angle positif = gauche, negatif = droite.
    const float omega = (float)sbot_requested_speed / WHEELSPAN;
    const float radians = fabs(degrees) * PI / 180.0f;
    const float ms = 1000.0f * radians / omega;
    if (!sbot_duration_ok(ms)) return;
    Omni.setCarRotate(degrees > 0 ? omega : -omega);
    Serial.println(F("Sbot: rotation"));
    sbot_wait_motion((unsigned long)ceil(ms));
    if (!sbot_fault) Serial.println(F("Sbot: arret"));
}

void sbot_main() {
    sbot_set_speed(50);
    sbot_move(SBOT_FORWARD, 50);
}

void setup() {
    Serial.begin(9600);
    sbot_init_robot();
    if (sbot_wait_for_start()) sbot_main();
    sbot_stop();
    sbot_armed = false;
    Serial.println(F("Sbot: fin du programme"));
}

void loop() {
    sbot_stop();
    delay(100);
}