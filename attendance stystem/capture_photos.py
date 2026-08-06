"""
capture_photos.py

Opens your webcam so you can take reference photos for the attendance system.
- Enter your name when prompted.
- Press SPACE to capture a photo (take 3-5 from slightly different angles).
- Press Q to quit when done.
Photos are saved to known_faces/<your_name>/.
"""

import os
import cv2

def capture(name):
    save_dir = os.path.join("known_faces", name)
    os.makedirs(save_dir, exist_ok=True)

    cam = cv2.VideoCapture(0)
    if not cam.isOpened():
        print("ERROR: Could not open webcam.")
        return

    count = len([f for f in os.listdir(save_dir) if f.endswith(".jpg")])
    print(f"Camera open. Press SPACE to capture, Q to quit.")
    print(f"Saving to: {save_dir}")

    while True:
        ok, frame = cam.read()
        if not ok:
            break

        display = frame.copy()
        cv2.putText(display, f"Photos: {count}  |  SPACE=capture  Q=quit",
                    (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)
        cv2.imshow(f"Capturing for: {name}", display)

        key = cv2.waitKey(1) & 0xFF
        if key == ord(' '):
            count += 1
            path = os.path.join(save_dir, f"photo{count}.jpg")
            cv2.imwrite(path, frame)
            print(f"  Saved {path}")
        elif key == ord('q'):
            break

    cam.release()
    cv2.destroyAllWindows()
    print(f"\nDone. {count} photo(s) saved for '{name}'.")

if __name__ == "__main__":
    name = input("Enter your name (no spaces, e.g. Vishal): ").strip()
    if not name:
        print("Name cannot be empty.")
    else:
        capture(name)
