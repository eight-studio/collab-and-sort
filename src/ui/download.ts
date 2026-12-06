/** 브라우저에서 텍스트를 파일로 내려받는다 (서버로 보내지 않음) */
export function downloadTextFile(fileName: string, content: string, type = 'text/csv;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // 다운로드가 시작된 뒤에 주소를 해제한다
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
