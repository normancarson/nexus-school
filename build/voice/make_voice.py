"""Records the student robot's lines with Kokoro (open weights, Apache 2.0).

Usage: python build/voice/make_voice.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin>
Needs kokoro-onnx, numpy and ffmpeg. Writes public/voice/*.mp3 and puts the timing of
every phrase, and the loudness that moves the robot's mouth, back into lines.json.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'src/campus/student/lines.json'
VOICE, SPEED, MOUTH_RATE = 'af_heart', 0.98, 20

models = Path(sys.argv[1])
tts = Kokoro(str(models / 'kokoro-v1.0.onnx'), str(models / 'voices-v1.0.bin'))
lines = json.loads(DATA.read_text('utf8'))
(ROOT / 'public/voice').mkdir(parents=True, exist_ok=True)

for name, line in lines.items():
    track, rate, times = [np.zeros(2400, np.float32)], 24000, []
    for phrase in line['phrases']:
        # Spelled out so the name is read as letters
        audio, rate = tts.create(phrase.replace('NIIT', 'N I I T'), voice=VOICE, speed=SPEED, lang='en-us')
        loud = np.flatnonzero(np.abs(audio) > 0.012)
        audio = audio[max(0, loud[0] - 600):loud[-1] + 1800]
        start = sum(map(len, track)) / rate
        track += [audio, np.zeros(int(rate * (0.1 if phrase.endswith(',') else 0.3)), np.float32)]
        times.append([round(start, 2), round(start + len(audio) / rate, 2)])
    audio = np.concatenate(track)
    size = rate // MOUTH_RATE
    level = np.array([np.sqrt(np.mean(audio[i:i + size] ** 2)) for i in range(0, len(audio), size)])
    level = np.clip(level / np.percentile(level, 95), 0, 1)
    line.update(times=times, seconds=round(len(audio) / rate, 2), mouth=''.join(str(int(v * 9)) for v in level))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-af', 'loudnorm=I=-17:TP=-1.5',
                    '-ar', '44100', '-b:a', '64k', str(ROOT / f'public/voice/{name}.mp3')], input=audio.tobytes(), check=True)
    print(name, line['seconds'])

DATA.write_text('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in lines.items()) + '\n}\n', 'utf8')
