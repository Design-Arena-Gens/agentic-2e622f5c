import { useState, useEffect } from 'react'
import Editor from '@monaco-editor/react'
import { Play, SkipBack, SkipForward, ChevronLeft, ChevronRight, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import './App.css'

interface ExecutionStep {
  line_number: number
  code_line: string
  variables: Record<string, any>
  call_stack: string[]
  output: string
}

interface ExecutionResponse {
  steps: ExecutionStep[]
  error: string | null
  success: boolean
}

function App() {
  const [code, setCode] = useState(`x = 5
y = 10
z = x + y
print(z)

def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)

result = factorial(5)
print(f"Factorial: {result}")`)
  
  const [steps, setSteps] = useState<ExecutionStep[]>([])
  const [currentStep, setCurrentStep] = useState(0)
  const [isExecuting, setIsExecuting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

  const executeCode = async () => {
    setIsExecuting(true)
    setError(null)
    setSteps([])
    setCurrentStep(0)

    try {
      const response = await fetch(`${API_URL}/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code }),
      })

      const data: ExecutionResponse = await response.json()

      if (data.success) {
        setSteps(data.steps)
        setCurrentStep(0)
      } else {
        setError(data.error || 'Execution failed')
      }
    } catch (err) {
      setError(`Failed to connect to backend: ${err}`)
    } finally {
      setIsExecuting(false)
    }
  }

  const handleStepForward = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1)
    }
  }

  const handleStepBackward = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleReset = () => {
    setCurrentStep(0)
  }

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' && steps.length > 0) {
      handleStepForward()
    } else if (e.key === 'ArrowLeft' && steps.length > 0) {
      handleStepBackward()
    } else if (e.key === 'Home' && steps.length > 0) {
      handleReset()
    }
  }

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [currentStep, steps])

  const currentStepData = steps[currentStep]

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-4 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-800">Python Code Visualizer</h1>
        <p className="text-sm text-slate-600 mt-1">Interactive step-by-step execution and data inspection</p>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row gap-4 p-4 overflow-hidden">
        <div className={`flex flex-col gap-4 transition-all duration-300 ${isSidebarCollapsed ? 'lg:w-12' : 'lg:w-1/2'}`}>
          {!isSidebarCollapsed && (
            <Card className="flex-1 flex flex-col shadow-md">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center justify-between">
                  <span>Code Editor</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsSidebarCollapsed(true)}
                    className="lg:hidden"
                    aria-label="Collapse editor"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 p-0 overflow-hidden">
                <Editor
                  height="100%"
                  defaultLanguage="python"
                  value={code}
                  onChange={(value) => setCode(value || '')}
                  theme="vs-light"
                  options={{
                    minimap: { enabled: false },
                    fontSize: 14,
                    fontFamily: 'Fira Code, Courier New, monospace',
                    lineNumbers: 'on',
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                  }}
                />
              </CardContent>
            </Card>
          )}

          {isSidebarCollapsed && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsSidebarCollapsed(false)}
              className="self-start"
              aria-label="Expand editor"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          )}
        </div>

        <div className={`flex flex-col gap-4 transition-all duration-300 ${isSidebarCollapsed ? 'flex-1' : 'lg:w-1/2'}`}>
          <Card className="flex-1 flex flex-col shadow-md overflow-hidden">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Visualization</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-auto">
              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="font-mono text-xs whitespace-pre-wrap">
                    {error}
                  </AlertDescription>
                </Alert>
              )}

              {steps.length === 0 && !error && (
                <div className="flex items-center justify-center h-full text-slate-400">
                  <p>Run code to see visualization</p>
                </div>
              )}

              {currentStepData && (
                <div className="space-y-4">
                  <div className="bg-slate-100 p-4 rounded-lg border border-slate-200">
                    <h3 className="text-sm font-semibold text-slate-700 mb-2">Current Line</h3>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono bg-green-100 text-green-800 px-2 py-1 rounded">
                        Line {currentStepData.line_number}
                      </span>
                      <code className="text-sm font-mono text-slate-800 flex-1">
                        {currentStepData.code_line}
                      </code>
                    </div>
                  </div>

                  <div className="bg-slate-100 p-4 rounded-lg border border-slate-200">
                    <h3 className="text-sm font-semibold text-slate-700 mb-2">Variables</h3>
                    {Object.keys(currentStepData.variables).length === 0 ? (
                      <p className="text-xs text-slate-500">No variables yet</p>
                    ) : (
                      <div className="space-y-2">
                        {Object.entries(currentStepData.variables).map(([key, value]) => (
                          <div
                            key={key}
                            className="flex items-start gap-2 bg-white p-2 rounded border border-slate-200"
                          >
                            <span className="text-xs font-mono font-semibold text-blue-700 min-w-20">
                              {key}
                            </span>
                            <span className="text-xs font-mono text-slate-700 flex-1 break-all">
                              {typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)}
                            </span>
                            <span className="text-xs text-slate-500 italic">
                              {Array.isArray(value) ? 'list' : typeof value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {currentStepData.call_stack.length > 0 && (
                    <div className="bg-slate-100 p-4 rounded-lg border border-slate-200">
                      <h3 className="text-sm font-semibold text-slate-700 mb-2">Call Stack</h3>
                      <div className="space-y-1">
                        {currentStepData.call_stack.slice(-5).map((func, idx) => (
                          <div
                            key={idx}
                            className="text-xs font-mono bg-white px-2 py-1 rounded border border-slate-200"
                          >
                            {func}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {currentStepData.output && (
                    <div className="bg-slate-100 p-4 rounded-lg border border-slate-200">
                      <h3 className="text-sm font-semibold text-slate-700 mb-2">Output</h3>
                      <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap bg-white p-2 rounded border border-slate-200">
                        {currentStepData.output}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 px-6 py-4 shadow-sm">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Button
              onClick={executeCode}
              disabled={isExecuting}
              className="bg-green-600 hover:bg-green-700 text-white"
              aria-label="Execute code"
            >
              <Play className="h-4 w-4 mr-2" />
              {isExecuting ? 'Executing...' : 'Run'}
            </Button>

            <Button
              onClick={handleReset}
              disabled={steps.length === 0}
              variant="outline"
              aria-label="Reset to first step"
            >
              <SkipBack className="h-4 w-4" />
            </Button>

            <Button
              onClick={handleStepBackward}
              disabled={steps.length === 0 || currentStep === 0}
              variant="outline"
              aria-label="Step backward"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <Button
              onClick={handleStepForward}
              disabled={steps.length === 0 || currentStep === steps.length - 1}
              variant="outline"
              aria-label="Step forward"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>

            <Button
              onClick={() => setCurrentStep(steps.length - 1)}
              disabled={steps.length === 0}
              variant="outline"
              aria-label="Jump to last step"
            >
              <SkipForward className="h-4 w-4" />
            </Button>
          </div>

          {steps.length > 0 && (
            <div className="text-sm text-slate-600">
              Step {currentStep + 1} of {steps.length}
            </div>
          )}
        </div>

        <div className="mt-2 text-xs text-slate-500 text-center">
          Keyboard shortcuts: ← Previous | → Next | Home Reset
        </div>
      </footer>
    </div>
  )
}

export default App
