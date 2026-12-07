Option Explicit
Dim files, shell, root, electron
Set files = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
root = files.GetParentFolderName(WScript.ScriptFullName)
electron = files.BuildPath(root, "node_modules\electron\dist\electron.exe")
If Not files.FileExists(electron) Then
  MsgBox "Run npm ci in the Konsey folder to install the desktop dependencies.", vbExclamation, "Konsey"
  WScript.Quit 1
End If
shell.CurrentDirectory = root
shell.Run Chr(34) & electron & Chr(34) & " .", 1, False
