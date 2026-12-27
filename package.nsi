Unicode true
RequestExecutionLevel user
Name "TouchRail"
OutFile "${OUT}/TouchRail-${VERSION}-${MODE}-x64.exe"
SetCompressor zlib
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "TouchRail"
VIAddVersionKey "ProductVersion" "${VERSION}.0"
VIAddVersionKey "FileVersion" "${VERSION}.0"
VIAddVersionKey "FileDescription" "TouchRail ${MODE} x64"
VIAddVersionKey "LegalCopyright" "Copyright 2026 TouchRail contributors"
VIAddVersionKey "CompanyName" "TouchRail contributors"
!if "${MODE}" == "Portable"
SilentInstall silent
!else
InstallDir "$LOCALAPPDATA\Programs\TouchRail"
Page components
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
!endif
Section "TouchRail"
SectionIn RO
!if "${MODE}" == "Portable"
InitPluginsDir
SetOutPath "$PLUGINSDIR\TouchRail"
!else
SetOutPath "$INSTDIR"
!endif
File /r "${ROOT}/*"
!if "${MODE}" == "Portable"
ExecWait '"$OUTDIR\node.exe" "$OUTDIR\rail.cjs"'
!else
CreateShortcut "$SMPROGRAMS\TouchRail.lnk" "$INSTDIR\node.exe" '"$INSTDIR\rail.cjs"' "" 0 SW_SHOWMINIMIZED
WriteUninstaller "$INSTDIR\Uninstall.exe"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\TouchRail" "DisplayName" "TouchRail"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\TouchRail" "UninstallString" '"$INSTDIR\Uninstall.exe"'
!endif
SectionEnd
!if "${MODE}" == "Setup"
Section /o "Start with Windows"
CreateShortcut "$SMSTARTUP\TouchRail.lnk" "$INSTDIR\node.exe" '"$INSTDIR\rail.cjs"' "" 0 SW_SHOWMINIMIZED
SectionEnd
Section /o "VS Code extension"
SetOutPath "$PROFILE\.vscode\extensions\localdev.touchrail-0.2.0"
File "${ROOT}/extension/extension.cjs"
File "${ROOT}/extension/package.json"
SectionEnd
Section -Finish
SetOutPath "$INSTDIR"
ExecShell "open" "$SMPROGRAMS\TouchRail.lnk"
SectionEnd
Section "Uninstall"
Delete "$SMSTARTUP\TouchRail.lnk"
Delete "$SMPROGRAMS\TouchRail.lnk"
DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\TouchRail"
Delete "$PROFILE\.vscode\extensions\localdev.touchrail-0.2.0\extension.cjs"
Delete "$PROFILE\.vscode\extensions\localdev.touchrail-0.2.0\package.json"
RMDir "$PROFILE\.vscode\extensions\localdev.touchrail-0.2.0"
Delete "$INSTDIR\node.exe"
Delete "$INSTDIR\rail.cjs"
Delete "$INSTDIR\NOTICE.txt"
Delete "$INSTDIR\Uninstall.exe"
RMDir /r "$INSTDIR\dist"
RMDir /r "$INSTDIR\node_modules"
RMDir /r "$INSTDIR\extension"
RMDir "$INSTDIR"
SectionEnd
!endif
