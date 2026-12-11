// Runs the washer motor and status light for ten seconds after a debounced button press.
constexpr int START_BUTTON = 32;
constexpr int WORK_LED = 25;
constexpr int MOTOR_GATE = 23;
constexpr unsigned long DEBOUNCE_MS = 40;
constexpr unsigned long RUN_MS = 10000;

bool rawButton = HIGH;
bool stableButton = HIGH;
bool running = false;
unsigned long changedAt = 0;
unsigned long startedAt = 0;

void setRunning(bool enabled) {
  running = enabled;
  digitalWrite(MOTOR_GATE, enabled ? HIGH : LOW);
  digitalWrite(WORK_LED, enabled ? HIGH : LOW);
}

void setup() {
  pinMode(START_BUTTON, INPUT_PULLUP);
  pinMode(WORK_LED, OUTPUT);
  pinMode(MOTOR_GATE, OUTPUT);
  setRunning(false);
  rawButton = stableButton = digitalRead(START_BUTTON);
}

void loop() {
  const unsigned long now = millis();
  if (running && now - startedAt >= RUN_MS) setRunning(false);

  const bool reading = digitalRead(START_BUTTON);
  if (reading != rawButton) {
    rawButton = reading;
    changedAt = now;
  }
  if (reading != stableButton && now - changedAt >= DEBOUNCE_MS) {
    stableButton = reading;
    if (stableButton == LOW && !running) {
      startedAt = now;
      setRunning(true);
    }
  }
  delay(2);
}
