; ASCII only: Tauri adds a UTF-8 BOM to the language file but not to this one,
; so Korean text written here would be garbled. The strings live in Korean.nsh.
!define MUI_DIRECTORYPAGE_TEXT_TOP "$(directoryTop)"
!define MUI_DIRECTORYPAGE_TEXT_DESTINATION "$(directoryLabel)"
!define MUI_UNCONFIRMPAGE_TEXT_TOP "$(uninstallTop)"
!define MUI_UNCONFIRMPAGE_TEXT_LOCATION "$(uninstallLabel)"
