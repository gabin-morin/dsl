
#include <Arduino.h>
#include <stdint.h>
#include <math.h>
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

irqISR(irq1, isr1);
MotorWheel wheel1(3, 2, 4, 5, &irq1);
irqISR(irq2, isr2);
MotorWheel wheel2(11, 12, 14, 15, &irq2);
irqISR(irq3, isr3);
MotorWheel wheel3(9, 8, 16, 17, &irq3);
irqISR(irq4, isr4);
MotorWheel wheel4(10, 7, 18, 19, &irq4);
Omni4WD Omni(&wheel1, &wheel2, &wheel3, &wheel4);

enum SbotDirection
{
    SBOT_FORWARD,
    SBOT_BACK,
    SBOT_LEFT,
    SBOT_RIGHT,
    SBOT_FORWARD_LEFT,
    SBOT_FORWARD_RIGHT,
    SBOT_BACK_LEFT,
    SBOT_BACK_RIGHT
};
void sbot_move(SbotDirection direction, int32_t distanceMM);

// Diagnostic : mouvement interdit tant que l'arret materiel n'est pas valide.
// Ne pas activer avant verification du controleur et des encodeurs.
//const bool SBOT_MOTION_ENABLED = false;
// Activer uniquement si un capteur TRIG/ECHO est reellement cable sur D6/D13.
const bool SBOT_ULTRASONIC_ENABLED = false;
const uint8_t SBOT_TRIG_PIN = 6;
const uint8_t SBOT_ECHO_PIN = 13;
const int32_t SBOT_MAX_TEST_SPEED = 50;
const unsigned long SBOT_MAX_ACTION_MS = 10000UL;
const unsigned int SBOT_PAUSE_MS = 200;
// Reference du camarade : 150 mm/s -> 162 deg/s, mesuree sur SON robot.
// A 50 mm/s, estimation lineaire de 54 deg/s, a calibrer.
const int SBOT_ROTATION_SPEED = 50;
const float SBOT_ROTATION_DEG_PER_S = 54.0f;
int64_t sbot_requested_speed = 30;
bool sbot_armed = false;
bool sbot_fault = false;

void sbot_pwm_off()
{
    analogWrite(3, 0);
    analogWrite(11, 0);
    analogWrite(9, 0);
    analogWrite(10, 0);
}

// Arret logiciel sans nouvelle regulation : ne garantit pas l'arret physique.
void sbot_stop()
{
    Omni.setCarStop();
    sbot_pwm_off();
}

void sbot_abort()
{
    sbot_armed = false;
    sbot_fault = true;
    sbot_stop();
    Serial.println(F("Sbot: mouvement verrouille"));
}

bool sbot_poll_stop()
{
    while (Serial.available() > 0)
    {
        if (Serial.read() == 's')
        {
            sbot_abort();
            return true;
        }
    }
    return sbot_fault;
}

void sbot_init_robot()
{
    sbot_armed = false;
    sbot_fault = false;
    sbot_pwm_off();
#if defined(TCCR1B) && defined(TCCR2B)
    TCCR1B = (TCCR1B & 0xF8) | 0x01;
    TCCR2B = (TCCR2B & 0xF8) | 0x01;
#endif
    Omni.PIDEnable(0.31, 0.01, 0, 10);
    if (SBOT_ULTRASONIC_ENABLED)
    {
        pinMode(SBOT_TRIG_PIN, OUTPUT);
        digitalWrite(SBOT_TRIG_PIN, LOW);
        pinMode(SBOT_ECHO_PIN, INPUT);
    }
    sbot_stop();
    Serial.println(F("Sbot: initialisation terminee, PWM = 0"));
}

bool sbot_wait_for_start()
{
    if (!SBOT_MOTION_ENABLED)
    {
        Serial.println(F("Sbot: diagnostic, mouvements desactives"));
        return false;
    }
    if (sbot_fault)
        return false;
    Serial.println(F("Sbot: g pour demarrer, s pour verrouiller"));
    for (;;)
    {
        sbot_pwm_off();
        if (Serial.available() > 0)
        {
            const int c = Serial.read();
            if (c == 's')
            {
                sbot_abort();
                return false;
            }
            if (c == 'g')
            {
                sbot_armed = true;
                return true;
            }
        }
        delay(10);
    }
}

bool sbot_speed_ok()
{
    return sbot_armed && !sbot_fault && !sbot_poll_stop() &&
           sbot_requested_speed > 0 && sbot_requested_speed <= SBOT_MAX_TEST_SPEED;
}

void sbot_set_speed(int64_t speedMMPS)
{
    sbot_requested_speed = speedMMPS;
    if (speedMMPS <= 0 || speedMMPS > SBOT_MAX_TEST_SPEED)
    {
        Serial.println(F("Sbot: vitesse invalide"));
        sbot_abort();
    }
}

bool sbot_duration_ok(float ms)
{
    if (!isfinite(ms) || ms < 0 || ms > SBOT_MAX_ACTION_MS)
    {
        Serial.println(F("Sbot: duree invalide"));
        sbot_abort();
        return false;
    }
    return true;
}

// Meme mecanisme de regulation que le runtime de reference, par tranches
// courtes pour lire le port serie. Aucun PID ne tourne apres le verrouillage.
bool sbot_regulated_wait(unsigned long duration)
{
    const unsigned long start = millis();
    for (;;)
    {
        if (!sbot_armed || sbot_fault || sbot_poll_stop())
            return false;
        const unsigned long elapsed = millis() - start;
        if (elapsed >= duration)
            return true;
        const unsigned long remaining = duration - elapsed;
        Omni.delayMS((unsigned int)(remaining > 10 ? 10 : remaining));
    }
}

void sbot_wait_motion(unsigned long duration)
{
    if (sbot_regulated_wait(duration))
    {
        // Arret normal du runtime du camarade : consigne nulle puis regulation.
        Omni.setCarStop();
        sbot_regulated_wait(SBOT_PAUSE_MS);
    }
    // Pas de nouvelle regulation a l'arret final.
    sbot_stop();
}

void sbot_move(SbotDirection direction, int32_t distanceMM)
{
    if (!sbot_speed_ok())
        return;
    if (distanceMM == 0)
        return;
    if (distanceMM < 0)
    {
        // Conserve la convention initiale Sbot : distance negative refusee.
        sbot_abort();
        return;
    }
    const int speed = (int)sbot_requested_speed;
    const float ms = 1000.0f * distanceMM / speed;
    if (!sbot_duration_ok(ms))
        return;
    switch (direction)
    {
    case SBOT_FORWARD:
        Omni.setCarAdvance(speed);
        break;
    case SBOT_BACK:
        Omni.setCarBackoff(speed);
        break;
    case SBOT_LEFT:
        Omni.setCarLeft(speed);
        break;
    case SBOT_RIGHT:
        Omni.setCarRight(speed);
        break;
    case SBOT_FORWARD_LEFT:
        Omni.setCarUpperLeft(speed);
        break;
    case SBOT_FORWARD_RIGHT:
        Omni.setCarUpperRight(speed);
        break;
    case SBOT_BACK_LEFT:
        Omni.setCarLowerLeft(speed);
        break;
    case SBOT_BACK_RIGHT:
        Omni.setCarLowerRight(speed);
        break;
    default:
        sbot_abort();
        return;
    }
    sbot_wait_motion((unsigned long)ceil(ms));
}

void sbot_turn(float degrees)
{
    if (!sbot_speed_ok() || degrees == 0)
        return;
    const float ms = fabs(degrees) / SBOT_ROTATION_DEG_PER_S * 1000.0f;
    if (!sbot_duration_ok(ms))
        return;
    if (degrees > 0)
        Omni.setCarRotateLeft(SBOT_ROTATION_SPEED);
    else
        Omni.setCarRotateRight(SBOT_ROTATION_SPEED);
    sbot_wait_motion((unsigned long)ceil(ms));
}

int32_t front_distance()
{
    if (!SBOT_ULTRASONIC_ENABLED)
    {
        Serial.println(F("Sbot: capteur non configure"));
        sbot_abort();
        return -1;
    }
    digitalWrite(SBOT_TRIG_PIN, LOW);
    delayMicroseconds(2);
    digitalWrite(SBOT_TRIG_PIN, HIGH);
    delayMicroseconds(10);
    digitalWrite(SBOT_TRIG_PIN, LOW);
    const unsigned long echo = pulseIn(SBOT_ECHO_PIN, HIGH, 30000UL);
    const float mm = echo * 0.343f / 2.0f;
    // Pas de mesure : ne pas inventer une distance libre de 4 metres.
    if (echo == 0 || mm > 4000.0f)
    {
        sbot_abort();
        return -1;
    }
    return (int32_t)(mm + 0.5f);
}

void sbot_main();
void square();

void sbot_main()
{
    sbot_set_speed(50);
    square();
}

void setup()
{
    Serial.begin(9600);
    sbot_init_robot();
}

bool sbot_program_done = false;

void loop()
{
    if (!sbot_program_done)
    {
        sbot_program_done = true;
        if (sbot_wait_for_start())
        {
            sbot_main();
        }
        sbot_armed = false;
        sbot_stop();
        Serial.println(F("Sbot: fin du programme"));
    }
    sbot_poll_stop();
    sbot_pwm_off();
    delay(10);
}