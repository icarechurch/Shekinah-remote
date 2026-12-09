# Cue Feedback Toast Placement

## Problem

The cue navigation confirmation toast is fixed near the bottom of the remote dashboard and can cover transport controls.

## Design

Keep the existing transient toast and its accessible status announcement, but position it at the top of the dashboard immediately below the 72px status header. Make the toast ignore pointer input so controls remain tappable if the toast overlaps content during its brief display.

## Scope

Only adjust the shared toast presentation. Preserve cue navigation behavior, message text, duration, and other command feedback.

## Verification

Run the repository typecheck and production build after the CSS change.
