import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Sidebar } from '../components/mcpanel/sidebar'
import { Header } from '../components/mcpanel/header'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Badge } from '../components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu'
import {
  Folder, File, FileText, FileCode, FileJson,
  ChevronRight, MoreVertical, Download, Edit, Trash2,
  Plus, Upload, Search, FolderOpen, Lock, Save, X, RotateCcw, FileCode as FileCodeIcon
} from 'lucide-react'
import { cn } from '../lib/utils'
import { apiGet, apiPut, apiPost, apiDelete } from '../lib/api'

interface FileEntry {
  name: string
  path: string
  isDirectory: boolean
  size: number
  modifiedAt: string
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

function getFileIcon(name: string, isDir: boolean) {
  if (isDir) return Folder
  const ext = name.split('.').pop()?.toLowerCase()
  switch (ext) {
    case 'json': return FileJson
    case 'properties': case 'toml': case 'yml': case 'yaml': return FileCode
    case 'txt': case 'log': return FileText
    default: return File
  }
}

function getLanguage(name: string) {
  const ext = name.split('.').pop()?.toLowerCase()
  switch (ext) {
    case 'json': return 'JSON'
    case 'properties': return 'Properties'
    case 'toml': return 'TOML'
    case 'yml': case 'yaml': return 'YAML'
    case 'txt': return 'Text'
    default: return 'Plain'
  }
}

export default function Files() {
  const queryClient = useQueryClient()
  const [currentPath, setCurrentPath] = useState('.')
  const [searchQuery, setSearchQuery] = useState('')
  const [editingFile, setEditingFile] = useState<FileEntry | null>(null)
  const [editContent, setEditContent] = useState('')
  const [originalContent, setOriginalContent] = useState('')

  const { data: files } = useQuery({
    queryKey: ['files', currentPath],
    queryFn: () => apiGet<FileEntry[]>(`/api/files/list?path=${encodeURIComponent(currentPath)}`),
  })

  const { data: fileData } = useQuery({
    queryKey: ['file-content', editingFile?.path],
    queryFn: async () => {
      const data = await apiGet<{ content: string }>(`/api/files/read?path=${encodeURIComponent(editingFile!.path)}`)
      setEditContent(data.content)
      setOriginalContent(data.content)
      return data
    },
    enabled: !!editingFile && !editingFile.isDirectory,
  })

  const saveMutation = useMutation({
    mutationFn: (data: { path: string; content: string }) => apiPut('/api/files/write', data),
    onSuccess: () => {
      setOriginalContent(editContent)
      queryClient.invalidateQueries({ queryKey: ['file-content', editingFile?.path] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (path: string) => apiDelete('/api/files/delete', { path }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['files'] }),
  })

  const sortedFiles = [...(files || [])].filter(f =>
    !searchQuery || f.name.toLowerCase().includes(searchQuery.toLowerCase())
  ).sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1
    return a.name.localeCompare(b.name)
  })

  const breadcrumbs = currentPath === '.' ? [] : currentPath.split('/').filter(Boolean)
  const hasChanges = editContent !== originalContent

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <main className="pl-64">
        <Header title="Arquivos" serverStatus="stopped" />
        <div className="p-6">
          <div className="grid gap-6 lg:grid-cols-2 h-[calc(100vh-130px)]">
            {/* File Tree */}
            <Card className="bg-card border-border flex flex-col">
              <CardHeader className="pb-3 space-y-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <FolderOpen className="h-4 w-4" /> Gerenciador de Arquivos
                  </CardTitle>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="gap-2"><Plus className="h-4 w-4" /> Nova Pasta</Button>
                    <Button variant="outline" size="sm" className="gap-2"><Upload className="h-4 w-4" /> Upload</Button>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-sm">
                  <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => setCurrentPath('.')}>/</Button>
                  {breadcrumbs.map((crumb, index) => (
                    <div key={index} className="flex items-center gap-1">
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => setCurrentPath(breadcrumbs.slice(0, index + 1).join('/'))}>{crumb}</Button>
                    </div>
                  ))}
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input placeholder="Buscar arquivos..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 bg-muted/50" />
                </div>
              </CardHeader>
              <CardContent className="flex-1 overflow-auto pt-0">
                <div className="space-y-1">
                  {sortedFiles.map((file) => {
                    const Icon = getFileIcon(file.name, file.isDirectory)
                    return (
                      <div key={file.path} className="flex items-center justify-between rounded-lg px-3 py-2 cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => file.isDirectory ? setCurrentPath(file.path) : setEditingFile(file)}>
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon className={cn("h-5 w-5 shrink-0", file.isDirectory ? 'text-primary' : 'text-muted-foreground')} />
                          <div className="min-w-0">
                            <span className="text-sm font-medium text-foreground truncate block">{file.name}</span>
                            {!file.isDirectory && <span className="text-xs text-muted-foreground">{formatBytes(file.size)}</span>}
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="icon" className="h-8 w-8"><MoreVertical className="h-4 w-4" /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem className="gap-2"><Download className="h-4 w-4" /> Baixar</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="gap-2 text-destructive" onClick={(e) => { e.stopPropagation(); if (confirm(`Deletar "${file.name}"?`)) deleteMutation.mutate(file.path) }}><Trash2 className="h-4 w-4" /> Excluir</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* File Editor */}
            {editingFile ? (
              <Card className="bg-card border-border flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-sm font-medium text-foreground">
                      <FileCodeIcon className="h-4 w-4 text-muted-foreground" />
                      {editingFile.name}
                      <Badge variant="outline" className="ml-2 text-xs">{getLanguage(editingFile.name)}</Badge>
                      {hasChanges && <Badge variant="secondary" className="ml-2 text-xs">Modificado</Badge>}
                    </CardTitle>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setEditContent(originalContent)} disabled={!hasChanges} className="gap-2"><RotateCcw className="h-4 w-4" /> Reverter</Button>
                      <Button size="sm" onClick={() => saveMutation.mutate({ path: editingFile.path, content: editContent })} disabled={!hasChanges} className="gap-2"><Save className="h-4 w-4" /> Salvar</Button>
                      <Button variant="ghost" size="icon" onClick={() => setEditingFile(null)}><X className="h-4 w-4" /></Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 pt-0">
                  <textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} className="w-full h-full min-h-[400px] font-mono text-sm bg-muted/30 rounded-lg p-4 resize-none border-0 focus:outline-none text-foreground" spellCheck={false} />
                </CardContent>
              </Card>
            ) : (
              <Card className="bg-card border-border flex items-center justify-center">
                <p className="text-sm text-muted-foreground">Selecione um arquivo para editar</p>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
