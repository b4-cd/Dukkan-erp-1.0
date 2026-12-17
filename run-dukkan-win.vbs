Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
appDir = scriptDir
dataDir = appDir & "\data"
logDir = dataDir & "\logs"
logFile = logDir & "\server.log"
If Not fso.FolderExists(dataDir) Then fso.CreateFolder(dataDir)
If Not fso.FolderExists(logDir) Then fso.CreateFolder(logDir)
cmd = "cmd /c cd /d """ & appDir & """ && set ""PORT=3000"" && set ""DATA_DIR=" & dataDir & """ && :loop" & vbCrLf & _
      "echo [%date% %time%] Starting Dukkan ERP server... >> """ & logFile & """" & vbCrLf & _
      "node server.js >> """ & logFile & """ 2>&1" & vbCrLf & _
      "echo [%date% %time%] Server exited. Restarting in 2s... >> """ & logFile & """" & vbCrLf & _
      "timeout /t 2 /nobreak >nul" & vbCrLf & _
      "goto loop"
WshShell.Run cmd, 0, False
