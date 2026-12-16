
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

irqISR(irq1, isr1);
MotorWheel wheel1(3, 2, 4, 5, &irq1);

irqISR(irq2, isr2);
MotorWheel wheel2(11, 12, 14, 15, &irq2);

irqISR(irq3, isr3);
MotorWheel wheel3(9, 8, 16, 17, &irq3);

irqISR(irq4, isr4);
MotorWheel wheel4(10, 7, 18, 19, &irq4);

Omni4WD Omni(&wheel1, &wheel2, &wheel3, &wheel4);

// Broches du capteur à ultrasons : à adapter au robot.
#define RB_TRIG_PIN 6
#define RB_ECHO_PIN 13
#define RB_MAX_DISTANCE_MM 4000.0
#define RB_PAUSE_MS 200

// Rotation : vitesse demandée à setCarRotateRight / setCarRotateLeft (mm/s), et vitesse
// à laquelle le robot tourne alors réellement, MESURÉE sur le robot (degrés par seconde).
// La formule de la bibliothèque Omni4WD (WHEELSPAN = 300 mm par défaut) prévoit 81 °/s,
// mais le robot tourne deux fois plus vite : Clock 90 calculé avec 81 °/s faisait 180°.
// Si les virages sont encore faux : nouvelle valeur = valeur actuelle x angle réel / angle demandé.
#define RB_ROTATION_SPEED 150
#define RB_ROTATION_DEG_PER_S 162.0

#define RB_FORWARD 0
#define RB_BACKWARD 1
#define RB_LEFT 2
#define RB_RIGHT 3

float rb_speed = 30.0;
unsigned long rb_start = 0;

void rb_stop()
{
    Omni.setCarStop();
    Omni.delayMS(RB_PAUSE_MS);
}

int rb_opposite(int dir)
{
    switch (dir)
    {
    case RB_FORWARD:
        return RB_BACKWARD;
    case RB_BACKWARD:
        return RB_FORWARD;
    case RB_LEFT:
        return RB_RIGHT;
    default:
        return RB_LEFT;
    }
}

void rb_move(int dir, float mm)
{
    if (mm < 0)
    {
        mm = -mm;
        dir = rb_opposite(dir);
    }
    if (mm == 0)
        return;
    int speed = (int)rb_speed;
    switch (dir)
    {
    case RB_FORWARD:
        Omni.setCarAdvance(speed);
        break;
    case RB_BACKWARD:
        Omni.setCarBackoff(speed);
        break;
    case RB_LEFT:
        Omni.setCarLeft(speed);
        break;
    default:
        Omni.setCarRight(speed);
        break;
    }
    unsigned int durationMs = mm / rb_speed * 1000.0;
    Omni.delayMS(durationMs);
    rb_stop();
}

void rb_turn(bool clockwise, float degrees)
{
    if (degrees < 0)
    {
        degrees = -degrees;
        clockwise = !clockwise;
    }
    if (degrees == 0)
        return;
    if (clockwise)
        Omni.setCarRotateRight(RB_ROTATION_SPEED);
    else
        Omni.setCarRotateLeft(RB_ROTATION_SPEED);
    unsigned int durationMs = degrees / RB_ROTATION_DEG_PER_S * 1000.0;
    Omni.delayMS(durationMs);
    rb_stop();
}

void rb_setSpeed(float mmPerSecond)
{
    if (mmPerSecond > 0)
        rb_speed = mmPerSecond;
}

float rb_getDistance()
{
    digitalWrite(RB_TRIG_PIN, LOW);
    delayMicroseconds(2);
    digitalWrite(RB_TRIG_PIN, HIGH);
    delayMicroseconds(10);
    digitalWrite(RB_TRIG_PIN, LOW);
    unsigned long echoMicroseconds = pulseIn(RB_ECHO_PIN, HIGH, 30000UL);
    if (echoMicroseconds == 0)
        return RB_MAX_DISTANCE_MM;
    float soundSpeedMmPerMicrosecond = 0.343;
    return echoMicroseconds * soundSpeedMmPerMicrosecond / 2.0;
}

float rb_getTimestamp()
{
    return millis() - rb_start;
}

// Adaptateurs Sbot : les quatre directions cardinales et les rotations
// deleguent directement aux fonctions rb_* du runtime de reference.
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

void sbot_set_speed(int64_t speedMMPS)
{
    rb_setSpeed((float)speedMMPS);
}

void sbot_stop()
{
    rb_stop();
}

void sbot_move(SbotDirection direction, int32_t distanceMM)
{
    const float mm = (float)distanceMM;
    switch (direction)
    {
    case SBOT_FORWARD:
        rb_move(RB_FORWARD, mm);
        return;
    case SBOT_BACK:
        rb_move(RB_BACKWARD, mm);
        return;
    case SBOT_LEFT:
        rb_move(RB_LEFT, mm);
        return;
    case SBOT_RIGHT:
        rb_move(RB_RIGHT, mm);
        return;
    default:
        break;
    }

    // Extension Sbot : les quatre diagonales absentes du runtime de reference.
    if (mm == 0)
        return;
    if (mm < 0)
    {
        switch (direction)
        {
        case SBOT_FORWARD_LEFT:
            direction = SBOT_BACK_RIGHT;
            break;
        case SBOT_FORWARD_RIGHT:
            direction = SBOT_BACK_LEFT;
            break;
        case SBOT_BACK_LEFT:
            direction = SBOT_FORWARD_RIGHT;
            break;
        case SBOT_BACK_RIGHT:
            direction = SBOT_FORWARD_LEFT;
            break;
        default:
            return;
        }
    }
    const int speed = (int)rb_speed;
    switch (direction)
    {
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
        return;
    }
    const unsigned int durationMs = fabs(mm) / rb_speed * 1000.0;
    Omni.delayMS(durationMs);
    rb_stop();
}

void sbot_turn(float degrees)
{
    // Sbot : angle negatif = horaire ; RoboML : true = horaire.
    rb_turn(degrees < 0, fabs(degrees));
}

int32_t front_distance()
{
    // Ne pas utiliser avant confirmation du capteur sur D6/D13.
    return (int32_t)rb_getDistance();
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
    TCCR1B = TCCR1B & 0xf8 | 0x01;
    TCCR2B = TCCR2B & 0xf8 | 0x01;
    Omni.PIDEnable(0.31, 0.01, 0, 10);
    pinMode(RB_TRIG_PIN, OUTPUT);
    pinMode(RB_ECHO_PIN, INPUT);
}

bool rb_programDone = false;

void loop()
{
    if (!rb_programDone)
    {
        rb_start = millis();
        sbot_main();
        rb_programDone = true;
    }
    Omni.setCarStop();
    Omni.delayMS(100);
}
