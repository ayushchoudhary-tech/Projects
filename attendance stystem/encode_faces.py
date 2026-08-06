"""
encode_faces.py

Scans the known_faces/ directory and builds a face-encoding database
(encodings.pickle) used by attendance_system.py for recognition.

Expected folder structure:

    known_faces/
        Alice/
            img1.jpg
            img2.jpg
        Bob/
            img1.jpg
            ...

Run this once, and again any time you add/remove people or photos:
    python encode_faces.py
"""

import os
import pickle
import face_recognition

KNOWN_FACES_DIR = "known_faces"
ENCODINGS_FILE = "encodings.pickle"


def build_encodings():
    known_encodings = []
    known_names = []

    if not os.path.isdir(KNOWN_FACES_DIR):
        raise FileNotFoundError(
            f"'{KNOWN_FACES_DIR}' folder not found. Create it and add a "
            f"subfolder per person containing their photos."
        )

    for person_name in sorted(os.listdir(KNOWN_FACES_DIR)):
        person_dir = os.path.join(KNOWN_FACES_DIR, person_name)
        if not os.path.isdir(person_dir):
            continue

        print(f"Processing {person_name}...")
        image_count = 0

        for filename in os.listdir(person_dir):
            if not filename.lower().endswith((".jpg", ".jpeg", ".png")):
                continue

            image_path = os.path.join(person_dir, filename)
            image = face_recognition.load_image_file(image_path)
            face_locations = face_recognition.face_locations(image, model="hog")

            if len(face_locations) == 0:
                print(f"  ! No face found in {filename}, skipping.")
                continue
            if len(face_locations) > 1:
                print(f"  ! Multiple faces found in {filename}, using the first one.")

            encoding = face_recognition.face_encodings(image, face_locations)[0]
            known_encodings.append(encoding)
            known_names.append(person_name)
            image_count += 1

        print(f"  -> {image_count} usable photo(s) encoded for {person_name}")

    if not known_encodings:
        raise RuntimeError("No faces were encoded. Check your known_faces folder.")

    with open(ENCODINGS_FILE, "wb") as f:
        pickle.dump({"encodings": known_encodings, "names": known_names}, f)

    print(f"\nSaved {len(known_encodings)} encodings to {ENCODINGS_FILE}")


if __name__ == "__main__":
    build_encodings()
