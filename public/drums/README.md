# JOE Drums

Open `/drums` in JOE-Music on HTTPS or localhost. For the widest MIDI support use current desktop Chrome or Edge. The app runs as static browser modules. No new server, cloud inference or credentials are required.

## Play

Tap the kit or use the keys below. Hold Shift for softer keyboard strikes. The four presets use synthesized one-shots. In Mixer, load an individual audio file of up to 10 seconds and 10 MB to replace a voice for the current session. Volume and pan affect local sound. Mute and solo also gate live MIDI output.

| Key | Zone | MIDI note by default |
| --- | --- | --- |
| Q | Crash 1 | 49 |
| W | Rack tom | 48 |
| E | Crash 2 | 57 |
| A | Closed hi-hat | 42 |
| S | Snare | 38 |
| D | Floor tom | 41 |
| F | Ride | 51 |
| Z | Left kick | 35 |
| X | Right kick | 36 |

## Surface setup

1. Fix the camera slightly above and in front of the cushions. Frame both feet. Use bright steady lighting and wired headphones for initial calibration.
2. Choose **Set up camera**. Start with zone motion and microphone confirmation. To play quietly without mic access, disable confirmation. Motion alone can trigger on a near miss.
3. Choose **Open camera & map**. Drag each zone to its point of contact, then use the slider to size the selected zone. Keep the zones apart. Disable unused pads under **Individual zones & dynamics**. Set up a new map after moving the camera.
4. With mic enabled, select a pad, press **Calibrate**, hold still for a second, then play five even medium hits about one second apart. The median time difference updates the shared microphone offset. The median strength adjusts only the selected pad. Repeat for other surfaces where needed.
5. Press **Play**, stay still during the first second, then strike the mapped surfaces. The status shows frame rate, accepted hits and motion candidates lacking mic confirmation. **Pause** stops triggering. Use **Camera settings → Turn off camera** to release the camera and mic. Hiding the page releases inputs and ends recording.

### Troubleshooting

- **Sticks crossing or hands triggering adjacent pads**. Try a band of bright green tape on one stick and pink on the other. Select Green + pink tips. Check the moving dots before arming. Keep similarly colored objects out of frame. A downstroke must move down in the camera image. Feet continue to use motion.
- **Soft strikes missing**. Increase sensitivity, reduce the mic threshold or widen the match window. A lower velocity curve makes quiet hits louder. Gain changes strength after a strike is detected.
- **Double hits or noise**. Shrink the zones, increase retrigger delay and move the mic closer to the cushions. Keep PA speakers away from the mic. Speaker bleed can confirm unrelated motion. Use headphones or turn off mic confirmation if necessary.
- **Slow rolls**. Shorten the retrigger delay. Motion needs a quiet interval to rearm. Tip tracking needs an upstroke. Actual frame rate, light, input and output buffers determine the usable speed. A webcam cannot establish physical contact on its own.

## MIDI and stage audio

For local sound, plug a wired USB audio interface into the computer. Connect its line outputs 1 and 2 to two mixer line inputs, pan left and right, and route the mixer to the PA. Start with levels down. Choose the interface in **MIDI & Audio**, or make it the system default before opening the page. Keep local drum sound enabled. Try **Test snare** and raise the level gradually. The click uses the same audio output, so turn it off before a performance.

For an external drum module, connect USB MIDI or use a USB MIDI interface with MIDI OUT going to the module's MIDI IN. Choose **Enable MIDI**, select the output port and use channel 10 unless the receiving instrument expects another channel. For a DAW, choose a virtual MIDI port as the output, receive that same port in the DAW, arm a drum instrument track and enable monitoring. Connect the module or DAW audio outputs to the mixer. Disable local drum sound to avoid hearing two kits. MIDI carries events, not audio. Master volume controls local audio only.

For an electronic kit as input, select its input port. Incoming note-on events match the first pad with that note, on any channel. They do not echo back to the output. Press Stop to pause detection, end recording or playback, stop the click, silence local voices and send All Notes Off on the selected output channel.

## Takes and privacy

Record with the red circle. Press it again or press Stop. Takes stores unquantized events in this browser's local storage. The session BPM is fixed while recording. Playback and looping use the current kit and mixer. Export a Standard MIDI File to preserve timings, original notes, channel and velocity. Export before clearing browser storage. Audio samples, camera frames and mic input are not saved in takes or uploaded by this app.

## How the detector works

The tracker downsamples video to 320 pixels wide. In motion mode, each ellipse compares frame differences with its own adaptive noise floor. Large changes across the frame are suppressed. Tip mode follows the largest qualifying connected component of each color and checks its downward trajectory against the seven hand zones. A microphone AudioWorklet detects sharp energy changes. With confirmation enabled, the app matches one onset to a group of simultaneous candidates inside the adjusted timing window. Motion strength and onset power estimate velocity. This is a heuristic detector. The on-screen counts describe events, not measured accuracy.

For a physical evaluation, record a known sequence of isolated hits, alternating rolls, simultaneous snare and kick hits, quiet strokes and deliberate near misses. Compare actual counts by zone against the exported events. Check timing with a separate recording of the physical impacts and the PA output before relying on it on stage.
