# Modal background scroll isolation
Status: Ready

Fix background document scrolling behind transitioned detail sheets and other native modal dialogs. Lock root/body scrolling while any modal is open, contain modal boundary overscroll, preserve inner scrolling, calendar swipes, keyboard/editor behavior, nesting, drag-dismiss, close/navigation cleanup and exact original page position. Keep visual layout stable including desktop scrollbar width. Validate actual touch/wheel at both boundaries, short/long/nested dialogs and close/reopen on320Large/390/430en/1440, existing notes bottom/calendar tests and targeted open/close/grip modal regression and shared UI gates. Deploy both authorized existing Workers, no schema/resources/private record writes.
