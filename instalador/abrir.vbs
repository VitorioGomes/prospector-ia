' Abre o Prospector IA sem janela preta: liga a tela (se ainda nao estiver ligada) e abre o navegador.
' E o que o atalho "Prospector IA" chama.
Set shell = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")

raiz = fs.GetParentFolderName(fs.GetParentFolderName(WScript.ScriptFullName))
node = fs.BuildPath(raiz, "node\node.exe")
If Not fs.FileExists(node) Then node = "node"

shell.CurrentDirectory = fs.BuildPath(raiz, "sistema")
On Error Resume Next
codigo = shell.Run("""" & node & """ src\tela.mjs", 0, True)
If Err.Number <> 0 Or codigo <> 0 Then
  MsgBox "Não consegui abrir o Prospector IA. Abra o instalador de novo para consertar.", vbExclamation, "Prospector IA"
End If
