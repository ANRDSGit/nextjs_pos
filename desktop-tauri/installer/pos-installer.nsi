; Furniture Shop POS - NSIS Installer
; Expects packaged files under: ..\package\win

!include "MUI2.nsh"

!define APP_NAME "Furniture Shop POS"
!define APP_EXE "Furniture Shop POS.exe"
!define APP_VERSION "0.1.0"
!define APP_PUBLISHER "Furniture Shop"
!define APP_ID "com.furniture-shop.pos"

!define SOURCE_DIR "${__FILEDIR__}/../package/win"
!define DIST_DIR "${__FILEDIR__}/../dist"

Name "${APP_NAME}"
OutFile "${DIST_DIR}/${APP_NAME} Setup ${APP_VERSION}.exe"
InstallDir "$PROGRAMFILES64\\FurnitureShopPOS"
InstallDirRegKey HKCU "Software\\${APP_PUBLISHER}\\${APP_NAME}" "InstallDir"
RequestExecutionLevel admin

!define MUI_ABORTWARNING

; Pages
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

; Languages
!insertmacro MUI_LANGUAGE "English"

Section "Install" SEC01
  SetOutPath "$INSTDIR"

  ; Main EXE
  File "${SOURCE_DIR}/${APP_EXE}"

  ; Packaged Next.js standalone runtime
  SetOutPath "$INSTDIR\\nextapp"
  File /r "${SOURCE_DIR}/nextapp/*.*"

  ; Optional portable Node runtime
  IfFileExists "${SOURCE_DIR}/node/node.exe" 0 +3
    SetOutPath "$INSTDIR\\node"
    File /r "${SOURCE_DIR}/node/*.*"

  ; Shortcuts
  CreateDirectory "$SMPROGRAMS\\${APP_NAME}"
  CreateShortCut "$SMPROGRAMS\\${APP_NAME}\\${APP_NAME}.lnk" "$INSTDIR\\${APP_EXE}"
  CreateShortCut "$DESKTOP\\${APP_NAME}.lnk" "$INSTDIR\\${APP_EXE}"

  ; Uninstaller
  WriteUninstaller "$INSTDIR\\Uninstall.exe"
  WriteRegStr HKCU "Software\\${APP_PUBLISHER}\\${APP_NAME}" "InstallDir" "$INSTDIR"
  WriteRegStr HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${APP_ID}" "DisplayName" "${APP_NAME}"
  WriteRegStr HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${APP_ID}" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${APP_ID}" "Publisher" "${APP_PUBLISHER}"
  WriteRegStr HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${APP_ID}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${APP_ID}" "UninstallString" "$INSTDIR\\Uninstall.exe"
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\\${APP_NAME}\\${APP_NAME}.lnk"
  RMDir "$SMPROGRAMS\\${APP_NAME}"

  Delete "$INSTDIR\\${APP_EXE}"
  RMDir /r "$INSTDIR\\nextapp"
  RMDir /r "$INSTDIR\\node"

  Delete "$INSTDIR\\Uninstall.exe"
  RMDir "$INSTDIR"

  DeleteRegKey HKCU "Software\\${APP_PUBLISHER}\\${APP_NAME}"
  DeleteRegKey HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${APP_ID}"
SectionEnd
