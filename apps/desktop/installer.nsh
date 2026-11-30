; 高分屏：不声明 DPI 时 Windows 会整窗位图拉伸，安装器发糊。
ManifestDPIAware true
ManifestDPIAwareness "PerMonitorV2,System"

; 每用户安装：探测目录可写。失败只提示，不抬 UAC。
; 默认目录由 electron-builder 每用户模式设为 %LOCALAPPDATA%\Programs\pig。不要改 appId。

!macro customHeader
  LangString DIR_NOT_WRITABLE ${LANG_SIMPCHINESE} "请选择当前用户可写的目录（不要选 Program Files）。"
  LangString DIR_NOT_WRITABLE ${LANG_ENGLISH} "Please choose a folder your account can write to (not Program Files)."
!macroend

; 不要出现「所有用户」页，也不要为它抬 UAC。
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

Function .onVerifyInstDir
  ClearErrors
  CreateDirectory "$INSTDIR"
  IfErrors pigDirNotWritable
  FileOpen $0 "$INSTDIR\pig-inst-write-test.tmp" w
  IfErrors pigDirNotWritable
  FileClose $0
  Delete "$INSTDIR\pig-inst-write-test.tmp"
  Return
pigDirNotWritable:
  MessageBox MB_ICONEXCLAMATION "$(DIR_NOT_WRITABLE)"
  Abort
FunctionEnd

; 运行中的映像不能以写方式打开：直接探测 pig.exe 占用，不起 PowerShell 查进程。
; 更新时应用已在自行退出，只等它；超过 10 秒才强杀。
!macro customCheckAppRunning
  ${If} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    StrCpy $R1 0
    ReadEnvStr $R2 USERNAME
    ${Do}
      ClearErrors
      FileOpen $R0 "$INSTDIR\${APP_EXECUTABLE_FILENAME}" a
      ${IfNot} ${Errors}
        FileClose $R0
        ${Break}
      ${EndIf}
      ${If} $R1 == 0
      ${AndIfNot} ${isUpdated}
        MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "$(appRunning)" /SD IDOK IDOK +2
        Quit
        DetailPrint "$(appClosing)"
        nsExec::Exec `"$SYSDIR\taskkill.exe" /IM "${APP_EXECUTABLE_FILENAME}" /FI "USERNAME eq $R2"`
        Pop $R0
      ${ElseIf} $R1 == 100
        nsExec::Exec `"$SYSDIR\taskkill.exe" /F /IM "${APP_EXECUTABLE_FILENAME}" /FI "USERNAME eq $R2"`
        Pop $R0
      ${ElseIf} $R1 > 150
        ${Break}
      ${EndIf}
      Sleep 100
      IntOp $R1 $R1 + 1
    ${Loop}
  ${EndIf}
!macroend

!ifndef BUILD_UNINSTALLER
  Var pigRelaunch
!endif

; 旧版应用用不带 /S 的 quitAndInstall() 拉起更新：同样静默安装，装完由这里重启应用。
!macro customInit
  ${If} ${isUpdated}
  ${AndIfNot} ${Silent}
    SetSilent silent
    StrCpy $pigRelaunch "1"
  ${EndIf}
!macroend

!macro customInstall
  ${If} $pigRelaunch == "1"
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "--updated"
  ${EndIf}
!macroend
