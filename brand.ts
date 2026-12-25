function loadMark(name:string) {
  const mark = new Image();
  mark.src = '/brand/'+name+'.png';
  return mark;
}

export const wordmark = loadMark('wordmark');
export const monogram = loadMark('rb');
