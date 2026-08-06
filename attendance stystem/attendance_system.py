"""
attendance_system.py

Live webcam attendance system using face recognition.
- Detects and recognizes any number of faces in each frame.
- Logs each recognized person's first appearance of the day to an
  Excel workbook (attendance.xlsx), one sheet per date.

Run encode_faces.py first to build encodings.pickle.

Controls:
    q  -  quit

Usage:
    python attendance_system.py
    python attendance_system.py --camera 1 --tolerance 0.5
"""

import argparse
import os
import pickle
from datetime import datetime

import cv2
import face_recognition
from openpyxl import Workbook, load_workbook

ENCODINGS_FILE = "encodings.pickle"
ATTENDANCE_FILE = "attendance.xlsx"


def load_known_faces():
    if not os.path.exists(ENCODINGS_FILE):
        raise FileNotFoundError(
            f"'{ENCODINGS_FILE}' not found. Run encode_faces.py first."
        )
    with open(ENCODINGS_FILE, "rb") as f:
        data = pickle.load(f)
    return data["encodings"], data["names"]


def get_or_create_sheet(workbook, sheet_name):
    if sheet_name in workbook.sheetnames:
        return workbook[sheet_name]
    sheet = workbook.create_sheet(sheet_name)
    sheet.append(["Name", "Time", "Status"])
    return sheet


def load_already_marked(sheet):
    marked = set()
    for row in sheet.iter_rows(min_row=2, values_only=True):
        if row and row[0]:
            marked.add(row[0])
    return marked


def mark_attendance(workbook, sheet, name, already_marked):
    if name in already_marked:
        return
    time_str = datetime.now().strftime("%H:%M:%S")
    sheet.append([name, time_str, "Present"])
    already_marked.add(name)
    workbook.save(ATTENDANCE_FILE)
    print(f"Marked present: {name} at {time_str}")


def run(camera_index, tolerance, process_every_n_frames):
    known_encodings, known_names = load_known_faces()

    today = datetime.now().strftime("%Y-%m-%d")
    if os.path.exists(ATTENDANCE_FILE):
        workbook = load_workbook(ATTENDANCE_FILE)
    else:
        workbook = Workbook()
        workbook.remove(workbook.active)

    sheet = get_or_create_sheet(workbook, today)
    already_marked = load_already_marked(sheet)

    video = cv2.VideoCapture(camera_index)
    if not video.isOpened():
        raise RuntimeError(f"Could not open camera index {camera_index}.")

    print("Press 'q' to quit.")
    frame_count = 0
    face_locations, face_names = [], []

    while True:
        ok, frame = video.read()
        if not ok:
            print("Failed to read from camera.")
            break

        frame_count += 1
        if frame_count % process_every_n_frames == 0:
            small_frame = cv2.resize(frame, (0, 0), fx=0.5, fy=0.5)
            rgb_small_frame = cv2.cvtColor(small_frame, cv2.COLOR_BGR2RGB)

            face_locations = face_recognition.face_locations(rgb_small_frame, model="hog")
            face_encodings = face_recognition.face_encodings(rgb_small_frame, face_locations)
            face_names = []

            for encoding in face_encodings:
                distances = face_recognition.face_distance(known_encodings, encoding)
                name = "Unknown"
                if len(distances) > 0:
                    best_match_index = distances.argmin()
                    if distances[best_match_index] <= tolerance:
                        name = known_names[best_match_index]
                        mark_attendance(workbook, sheet, name, already_marked)
                face_names.append(name)

        # Draw boxes (scale back up since detection ran on a half-size frame)
        for (top, right, bottom, left), name in zip(face_locations, face_names):
            top, right, bottom, left = top * 2, right * 2, bottom * 2, left * 2
            color = (0, 200, 0) if name != "Unknown" else (0, 0, 200)
            cv2.rectangle(frame, (left, top), (right, bottom), color, 2)
            cv2.rectangle(frame, (left, bottom - 25), (right, bottom), color, cv2.FILLED)
            cv2.putText(frame, name, (left + 6, bottom - 6),
                        cv2.FONT_HERSHEY_DUPLEX, 0.6, (255, 255, 255), 1)

        cv2.imshow("Attendance - press q to quit", frame)
        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

    video.release()
    cv2.destroyAllWindows()
    workbook.save(ATTENDANCE_FILE)
    print(f"\nAttendance saved to {ATTENDANCE_FILE} (sheet: {today})")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--camera", type=int, default=0, help="Camera index (default 0)")
    parser.add_argument("--tolerance", type=float, default=0.5,
                         help="Lower = stricter match (default 0.5)")
    parser.add_argument("--every-n-frames", type=int, default=2,
                         help="Process every Nth frame for speed (default 2)")
    args = parser.parse_args()

    run(args.camera, args.tolerance, args.every_n_frames)
