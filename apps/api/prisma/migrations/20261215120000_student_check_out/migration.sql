-- Student check-in and check-out times. Adds two empty (NULL) columns; existing rows are not changed.
ALTER TABLE "student_attendance"
    ADD COLUMN "checkInAt" TIMESTAMP(3),
    ADD COLUMN "checkOutAt" TIMESTAMP(3);
