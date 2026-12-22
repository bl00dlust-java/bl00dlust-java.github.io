"""Static preview, gzip and /beta/ scope, no server-side app code."""
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit,unquote
from mimetypes import guess_type
import gzip,sys
root=Path('dist').resolve()
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=unquote(urlsplit(self.path).path)
  file=(root/path[6:]).resolve()
  if file.is_dir():file=file/'index.html'
  if not path.startswith('/beta/') or not file.is_relative_to(root) or not file.is_file():return self.send_error(404)
  data=file.read_bytes()
  self.send_response(200)
  if file.suffix in ['.css','.js','.json','.html','.webmanifest'] and 'gzip' in self.headers.get('Accept-Encoding',''):
   data=gzip.compress(data)
   self.send_header('Content-Encoding','gzip')
  self.send_header('Content-Type',guess_type(file)[0] or 'application/octet-stream')
  self.send_header('Content-Length',str(len(data)))
  self.end_headers()
  self.wfile.write(data)
ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1]) if len(sys.argv)>1 else 8014),Handler).serve_forever()
