# Proof-of-life ping

## What this is

Your vault has a secret ping URL — a web address that only you know. When something you already use every day
(your phone, your laptop, a browser tab) silently sends a quick signal to that URL, the app knows you are still
around and extends your check-in deadline without any action on your part. Think of it as the digital equivalent
of your lights turning on in the evening: proof you are home, no announcement required.

One important note about how you automate this: use an **app-opened** trigger, not a time-of-day trigger. A
time-of-day alarm would continue firing on a schedule even after you can no longer use your phone, defeating the
whole purpose. When your phone goes untouched, an app-opened trigger naturally stops sending pings, and the app
will eventually begin the check-in reminder sequence. That is exactly what you want.

---

## iOS

You can set this up using the Shortcuts app that comes built in to iOS.

1. Open the **Shortcuts** app and go to the **Automation** tab at the bottom.
2. Tap the **+** button in the top-right corner, then choose **New Automation**.
3. Scroll down and tap **App** (or "App Opened"), then choose one or more apps you open every day — your
   messages app, your browser, your music player. Tap **Next**.
4. Make sure **Run Immediately** is selected (some iOS versions label this "Run After Confirmation" — you want
   the version that does **not** ask you to confirm).
5. Tap **New Blank Automation**, then **Add Action**.
6. Search for **URL** and add a **URL** action. Paste your ping URL into the URL field.
7. Add a second action: search for **Get Contents of URL**. Connect it to the URL action from the previous step.
8. In the **Get Contents of URL** action, change the **Method** from GET to **POST**. Leave the request body
   empty.
9. Optionally add a final action: search for **Nothing** (or just leave it). The automation does not need to
   show any output.
10. Tap **Done**. The next time you open one of the chosen apps, the ping fires silently in the background.

If you want the automation to run without any notification at all, tap the automation name after saving it, then
turn off **Notify When Run**.

---

## Android

Setup steps vary by manufacturer, but the general approach is the same on most devices.

**Using your device's built-in automation or routines feature:**

1. Open your device's **Routines**, **Bixby Routines**, **Automation**, or similar built-in feature (the name
   differs by manufacturer; it is usually found in Settings or the Quick Settings panel).
2. Create a new routine with the trigger: **App opened** (choose one or more apps you use daily).
3. Add an action: look for **HTTP request**, **Web request**, or **Custom webhook** among the available actions.
4. Set the method to **POST**, paste your ping URL, and leave the body empty. Save the routine.

If your device's built-in tools do not include a web-request action, any app that can send an HTTP POST request
on a trigger will work. The concept is straightforward: on the "app opened" trigger, send a POST request with no
body to your ping URL. You do not need a specific tool — the URL is just a web address that accepts a POST.

---

## Why app-opened, not time-of-day

There is an important asymmetry here. While you are alive, you open apps on your phone every single day. An
app-opened trigger fires constantly and reliably. The moment you can no longer use your phone, it stops — and
after the passive cap runs out (three times your chosen check-in interval), the app starts sending you
reminders, then proceeds through the grace period, and finally releases the vault.

A time-of-day trigger has the opposite property: it keeps firing on its schedule regardless of whether you are
using the phone. If the trigger is set for 9 AM every day, it will continue sending pings at 9 AM long after the
phone is untouched. That delay is baked in — up to three intervals of false signals before the app even begins
to suspect something is wrong. App-opened stops the moment the phone stops being used, which is exactly the
signal you want.

---

## Rotating your ping URL

If your ping URL is ever exposed — in a screenshot, a shared log, or a configuration file someone else can
see — rotate it immediately. Open the app, go to the Proof-of-life ping panel in settings, and choose
**Rotate**. The old URL stops working instantly. The app generates a new token, shows it to you once, and you
update your automation with the new URL. Old automations using the previous URL will receive a 404 response and
have no effect on your vault.
