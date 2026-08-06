# Face Recognition Attendance System

## What it does
- Watches your webcam and detects every face in frame (handles multiple people at once).
- Matches each face against reference photos you provide.
- The first time someone is recognized each day, logs their name + time to `attendance.xlsx` (one sheet per date).
- Shows a live window with a box and name over each face so you can see what it's doing.

## 1. Install dependencies
Recommended: Python 3.9–3.11.

```
pip install -r requirements.txt
```

**Note on `dlib`** (used internally by `face_recognition`):
- **Windows:** `pip install dlib` often fails to build from source. Easiest fix: install Anaconda and run `conda install -c conda-forge dlib`, then `pip install face_recognition`. Alternatively, search for a prebuilt dlib `.whl` matching your Python version and install that first.
- **Mac/Linux:** usually works with plain pip, but you may need `cmake` first (`brew install cmake` or `sudo apt install cmake build-essential`).

## 2. Add reference photos
Create this folder structure next to the scripts:

```
known_faces/
    Alice/
        photo1.jpg
        photo2.jpg
    Bob/
        photo1.jpg
```

2–4 clear, well-lit photos per person (slightly different angles) improves accuracy.

## 3. Build the face encodings
```
python encode_faces.py
```
Re-run this whenever you add, remove, or change people/photos.

## 4. Run the attendance system
```
python attendance_system.py
```
- Green box + name = recognized. Red box + "Unknown" = not enrolled.
- Press **q** to quit.
- `attendance.xlsx` is created/updated automatically, with one sheet per date and columns `Name | Time | Status`.
- Each person is logged only once per day, even if they leave and re-enter frame.

## Tuning
- `--tolerance` (default `0.5`): lower = stricter matching (fewer false positives, more missed matches). Try `0.45`–`0.6`.
- `--camera`: change if you have multiple webcams (`0`, `1`, `2`…).
- `--every-n-frames` (default `2`): raise this if the video feels slow; it skips recognition on some frames to save CPU.

## Things to know
- Lighting and camera angle affect accuracy — test before relying on it for anything important.
- Uses the CPU-based HOG detector (fast, no GPU needed) rather than the more accurate but slower CNN model.
- No anti-spoofing — a photo or screen image could fool it. Don't use this for security access control, just attendance logging.

## Possible next steps
- Add a "Time Out" column by logging the last-seen time too.
- Auto-email or summarize `attendance.xlsx` at the end of each day.
- Swap the HOG model for the CNN model if you have a GPU and want higher accuracy.
