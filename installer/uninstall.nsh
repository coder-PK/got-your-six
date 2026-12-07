; Added to the Windows installer by electron-builder (package.json, build.nsis.include).
; Uninstalling removes the app's entry in Windows' list of programs to start at sign-in
; (electron/main.ts, LOGIN_ITEM), so nothing is left pointing at a deleted program.
; An update also runs the old uninstaller, so the entry stays then.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Got Your Six"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "Got Your Six"
  ${endIf}
!macroend
