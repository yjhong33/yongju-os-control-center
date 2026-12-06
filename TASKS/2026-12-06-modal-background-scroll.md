# Modal background scroll isolation
Status: Completed

Fix background document scrolling behind transitioned detail sheets and other native modal dialogs. Lock root/body scrolling while any modal is open, contain modal boundary overscroll, preserve inner scrolling, calendar swipes, keyboard/editor behavior, nesting, drag-dismiss, close/navigation cleanup and exact original page position. Keep visual layout stable including desktop scrollbar width. Validate actual touch/wheel at both boundaries, short/long/nested dialogs and close/reopen on320Large/390/430en/1440, existing notes bottom/calendar tests and targeted open/close/grip modal regression and shared UI gates. Deploy both authorized existing Workers, no schema/resources/private record writes.

Owner follow-up in this active task: touching a habit-rate link to scroll immediately paints a selected-looking row. Restrict hover/press paint to fine mouse pointers, preserve keyboard focus and genuine tap navigation, and avoid touch-down prewarming. Validate held finger, scroll/cancel, no sticky hover and actual tap/Enter with dense habit rows. Include in the same final rollout.
