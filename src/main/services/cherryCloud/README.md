# Cherry Cloud credentials

`DesktopRegionService` reads the legacy credential file at startup. A trusted,
unexpired session with a recognized origin can supply the initial desktop
region. Without such a session, startup uses system settings.
