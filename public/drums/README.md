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

## Map a kit in 3D

1. Choose **Connect camera → 3D hands**. Pick index finger, any fingertip or palm. Turn mic confirmation off for air drumming. Turn it on for physical surfaces if taps are audible. Use wired headphones during setup.
2. Place the camera a little above and in front of your hands. Use bright steady lighting. Leave room for the entire hand to move above and below the virtual drumhead. Keep both feet visible for kick zones or disable them under **Individual zones & dynamics**.
3. Choose a pad in the list. Press **Set surface**, then hold one index finger or palm steady at its intended center. For any-fingertip mode use your index finger for placement. Wait for the confirmation. Repeat for other hand pads. Drag to move a pad or tap an empty spot to reposition the selected pad. Set size and tilt to match the surface.
4. Use **Side view** to check the gap between your hand and the drum. Adjust **Depth** if needed. The green guide projects the index or palm onto the nearest head. In the camera view, the white skeleton shows the estimated joint positions. Green circles show the points that can trigger a hit.
5. For physical hits with the mic enabled, select **Calibrate** after placing the drum. Play five separate medium taps about one second apart. This sets the shared mic offset and the chosen pad's gain. It is independent of **Set surface**.
6. Press **Play**, lift your hand and strike down through the drumhead. The last-strike view marks where the estimated path crossed the drum, identifies the finger or palm and shows velocity. Yellow-green flashes indicate accepted hits. Press Pause to stop tracking hits. Camera settings can release the camera and microphone.

The 3D map uses a single camera. Depth depends on apparent palm size and pose. Keep the same camera position and a similar hand orientation when playing. If you stop at a cushion before triggering, set the virtual surface just above the physical cushion. The most stable starting point is a single index finger in bright light. Use green and pink tip mode for drumsticks. The two kick zones operate on motion in every mode.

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

Hand mode loads the MediaPipe Tasks Vision runtime from jsDelivr and the Hand Landmarker model from Google. Inference runs on device in a worker where supported, with a main-thread fallback. If the download fails, try Motion in camera settings. The app projects 21 landmarks per hand into camera space using relative depth and palm scale. A separate palm point is derived from wrist and middle knuckle. Each 3D disc and the corresponding hit calculation use one shared plane. The detector interpolates an approaching joint's plane crossing, rejects hits outside the radius, and rearms on lift. This estimates contact, with no physical depth sensor. Frame rate in the status panel measures the camera loop, not model throughput.

For stick markers, motion zones and kicks, the tracker downsamples video to 320 pixels wide. In motion mode, each ellipse compares frame differences with its own adaptive noise floor. Large changes across the frame are suppressed. Tip mode follows the largest qualifying connected component of each color and checks its downward trajectory against the seven hand zones. A microphone AudioWorklet detects sharp energy changes. With confirmation enabled, the app matches one onset to a group of simultaneous candidates inside the adjusted timing window. Motion strength and onset power estimate velocity. This is a heuristic detector. The on-screen counts describe events, not measured accuracy.

For a physical evaluation, record a known sequence of isolated hits, alternating rolls, simultaneous snare and kick hits, quiet strokes and deliberate near misses. Compare actual counts by zone against the exported events. Check timing with a separate recording of the physical impacts and the PA output before relying on it on stage.
