
#include <Arduino.h>
#include <stdint.h>
#include <math.h>
#include <PinChangeInt.h>
#include <PinChangeIntConfig.h>
#include <EEPROM.h>
#define _NAMIKI_MOTOR
#include <fuzzy_table.h>
#include <PID_Beta6.h>
#include <MotorWheel.h>
#include <Omni4WD.h>
#include <Wire.h>

// Brochage et PID repris du sketch RB0021_Omni4WD_PID.ino.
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

// Prototype explicite
void sbot_move(SbotDirection direction, int32_t distanceMM);

// Limites provisoires pour des essais supervises, pas des specifications constructeur.
const int32_t SBOT_MAX_TEST_SPEED = 100;
const unsigned long SBOT_MAX_ACTION_MS = 10000UL;
int64_t sbot_requested_speed = 30;

void sbot_stop()
{
    Omni.setCarStop();
    // setCarStop change seulement la consigne dans cette version de la lib.
    // Couper egalement la commande PWM ; le robot peut encore rouler par inertie.
    wheel1.runPWM(0, wheel1.getDesiredDir(), false);
    wheel2.runPWM(0, wheel2.getDesiredDir(), false);
    wheel3.runPWM(0, wheel3.getDesiredDir(), false);
    wheel4.runPWM(0, wheel4.getDesiredDir(), false);
}

void sbot_init_robot()
{
#if defined(TCCR1B) && defined(TCCR2B)
    TCCR1B = (TCCR1B & 0xf8) | 0x01;
    TCCR2B = (TCCR2B & 0xf8) | 0x01;
#endif
    Omni.PIDEnable(0.31, 0.01, 0, 10);
    sbot_stop();
}

int32_t front_distance()
{
    // Demander une mesure en centimetres
    Wire.beginTransmission(0x70);
    Wire.write(0x00);
    Wire.write(0x51);

    if (Wire.endTransmission() != 0)
        return -1;

    // Attendre la mesure du capteur
    delay(70);

    // Selectionner le registre de distance
    Wire.beginTransmission(0x70);
    Wire.write(0x02);

    if (Wire.endTransmission() != 0)
        return -1;

    // Recuperer les deux octets
    Wire.requestFrom(0x70, 2);

    if (Wire.available() < 2)
        return -1;

    uint16_t high = Wire.read();
    uint16_t low = Wire.read();

    uint16_t distance = (high << 8) | low;

    if (distance == 0)
        return -1;

    // Conversion en millimetres
    return (int32_t)distance * 10L;
}

void sbot_set_speed(int64_t speedMMPS)
{
    sbot_requested_speed = speedMMPS;
    if (speedMMPS < 0 || speedMMPS > SBOT_MAX_TEST_SPEED)
    {
        sbot_stop();
        Serial.println("Sbot: vitesse hors limite de test (mm/s)");
    }
}

bool sbot_speed_ok()
{
    if (sbot_requested_speed <= 0 ||
        sbot_requested_speed > SBOT_MAX_TEST_SPEED)
    {
        sbot_stop();
        Serial.println("Sbot: mouvement refuse, vitesse invalide");
        return false;
    }
    return true;
}

bool sbot_duration_ok(float ms)
{
    if (!isfinite(ms) || ms < 0 || ms > SBOT_MAX_ACTION_MS)
    {
        sbot_stop();
        Serial.println("Sbot: duree de mouvement hors limite");
        return false;
    }
    return true;
}

void sbot_wait_motion(unsigned long duration)
{
    const unsigned long start = millis();
    while (millis() - start < duration)
    {
        // Omni.PIDRegulate utilise && : une roue peut empecher
        // la regulation des suivantes. Appeler les quatre separement.
        wheel1.PIDRegulate();
        wheel2.PIDRegulate();
        wheel3.PIDRegulate();
        wheel4.PIDRegulate();
        delay(1);
    }
    sbot_stop();
}

void sbot_move(SbotDirection direction, int32_t distanceMM)
{
    if (distanceMM == 0)
    {
        sbot_stop();
        return;
    }
    if (distanceMM < 0)
    {
        sbot_stop();
        Serial.println("Sbot: distance negative");
        return;
    }
    if (!sbot_speed_ok())
        return;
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
        sbot_stop();
        return;
    }
    sbot_wait_motion((unsigned long)ceil(ms));
}

void sbot_turn(float degrees)
{
    // Convention : angle positif = gauche, negatif = droite.
    if (degrees == 0)
    {
        sbot_stop();
        return;
    }
    if (!sbot_speed_ok())
        return;
    // Omni4WD::setCarMove applique omega * WHEELSPAN aux roues.
    // Cette formule borne donc la consigne de vitesse des roues en rotation.
    const float omega = (float)sbot_requested_speed / WHEELSPAN;
    const float radians = fabs(degrees) * PI / 180.0f;
    const float ms = 1000.0f * radians / omega;
    if (!sbot_duration_ok(ms))
        return;
    Omni.setCarRotate(degrees > 0 ? omega : -omega);
    sbot_wait_motion((unsigned long)ceil(ms));
}

void sbot_main();
void square();

void sbot_main()
{
    sbot_set_speed(50);
    square();
}

void square()
{
    int32_t count = 0;
    int32_t distance = (30 * 10L);
    while ((count < 4))
    {
        sbot_move(SBOT_FORWARD, distance);
        sbot_turn(-90);
        count = (count + 1);
    }
}

void setup()
{
    Serial.begin(9600);
    Wire.begin();

    sbot_init_robot();

    sbot_main();
    sbot_stop();
}

void loop()
{
}