from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import sys
import io
import ast
import json
from typing import List, Dict, Any, Optional
import traceback as tb

app = FastAPI()

# Disable CORS. Do not remove this for full-stack development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)

class CodeExecutionRequest(BaseModel):
    code: str

class ExecutionStep(BaseModel):
    line_number: int
    code_line: str
    variables: Dict[str, Any]
    call_stack: List[str]
    output: str

class CodeExecutionResponse(BaseModel):
    steps: List[ExecutionStep]
    error: Optional[str] = None
    success: bool

class PythonTracer:
    def __init__(self):
        self.steps = []
        self.current_output = io.StringIO()
        self.original_stdout = sys.stdout
        
    def trace_calls(self, frame, event, arg):
        if event not in ['line', 'call', 'return']:
            return self.trace_calls
            
        code = frame.f_code
        filename = code.co_filename
        
        if filename != '<string>':
            return self.trace_calls
            
        if event == 'line':
            line_no = frame.f_lineno
            
            local_vars = {}
            for key, value in frame.f_locals.items():
                if not key.startswith('__'):
                    try:
                        if isinstance(value, (int, float, str, bool, type(None))):
                            local_vars[key] = value
                        elif isinstance(value, list):
                            local_vars[key] = value[:100]
                        elif isinstance(value, dict):
                            local_vars[key] = {k: v for k, v in list(value.items())[:100]}
                        elif isinstance(value, set):
                            local_vars[key] = list(value)[:100]
                        elif isinstance(value, tuple):
                            local_vars[key] = list(value)[:100]
                        else:
                            local_vars[key] = str(type(value).__name__)
                    except:
                        local_vars[key] = "<unable to serialize>"
            
            call_stack = []
            current_frame = frame
            while current_frame:
                func_name = current_frame.f_code.co_name
                if func_name != '<module>':
                    call_stack.append(func_name)
                current_frame = current_frame.f_back
            call_stack.reverse()
            
            code_lines = frame.f_code.co_consts[0] if frame.f_code.co_consts else ""
            if hasattr(frame, 'f_globals') and '__code_lines__' in frame.f_globals:
                code_lines = frame.f_globals['__code_lines__']
                if 0 < line_no <= len(code_lines):
                    code_line = code_lines[line_no - 1]
                else:
                    code_line = ""
            else:
                code_line = ""
            
            output = self.current_output.getvalue()
            
            step = ExecutionStep(
                line_number=line_no,
                code_line=code_line,
                variables=local_vars,
                call_stack=call_stack,
                output=output
            )
            self.steps.append(step)
        
        return self.trace_calls
    
    def execute(self, code: str):
        sys.stdout = self.current_output
        
        try:
            code_lines = code.split('\n')
            compiled_code = compile(code, '<string>', 'exec')
            
            global_vars = {
                '__name__': '__main__',
                '__code_lines__': code_lines
            }
            
            sys.settrace(self.trace_calls)
            exec(compiled_code, global_vars)
            sys.settrace(None)
            
            sys.stdout = self.original_stdout
            return CodeExecutionResponse(steps=self.steps, success=True)
            
        except Exception as e:
            sys.settrace(None)
            sys.stdout = self.original_stdout
            error_msg = f"{type(e).__name__}: {str(e)}\n{tb.format_exc()}"
            return CodeExecutionResponse(steps=self.steps, error=error_msg, success=False)

@app.get("/healthz")
async def healthz():
    return {"status": "ok"}

@app.post("/execute", response_model=CodeExecutionResponse)
async def execute_code(request: CodeExecutionRequest):
    try:
        tracer = PythonTracer()
        result = tracer.execute(request.code)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
