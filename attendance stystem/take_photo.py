import os
import sys
import cv2

if len(sys.argv) > 1:
    NAME = " ".join(sys.argv[1:])
else:
    NAME = input("Enter person's name: ").strip()
SAVE_DIR = os.path.join("known_faces", NAME)
os.makedirs(SAVE_DIR, exist_ok=True)

cam = cv2.VideoCapture(0)
if not cam.isOpened():
    print("ERROR: Could not open webcam.")
    exit(1)

TOTAL = 5
captured = 0

print(f"Taking {TOTAL} photos for '{NAME}'. Look at the camera!")

while captured < TOTAL:
    countdown = 3
    while countdown > 0:
        ok, frame = cam.read()
        if not ok:
            break
        msg = f"Photo {captured+1}/{TOTAL}  —  capturing in {countdown}..."
        cv2.putText(frame, msg, (10, 40), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 200, 0), 2)
        cv2.imshow("Taking photo — look at the camera", frame)
        cv2.waitKey(1000)
        countdown -= 1

    ok, frame = cam.read()
    if not ok:
        break
    path = os.path.join(SAVE_DIR, f"photo{captured+1}.jpg")
    cv2.imwrite(path, frame)
    captured += 1
    print(f"  Saved {path}")

    flash = frame.copy()
    cv2.putText(flash, "Captured!", (10, 40), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 255, 255), 2)
    cv2.imshow("Taking photo — look at the camera", flash)
    cv2.waitKey(800)

cam.release()
cv2.destroyAllWindows()
print(f"\nDone. {captured} photos saved to {SAVE_DIR}")
