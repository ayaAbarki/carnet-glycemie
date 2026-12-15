// Transforme des pages HTML (A4 paysage) en fichier PDF téléchargé directement.
// html2canvas « photographie » chaque page : l'arabe est donc rendu correctement par le navigateur.
let loading = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('Chargement impossible : ' + src));
    document.head.appendChild(s);
  });
}

export function ensureLibs() {
  loading ||= Promise.all([
    window.jspdf ? null : loadScript('lib/jspdf.umd.min.js'),
    window.html2canvas ? null : loadScript('lib/html2canvas.min.js')
  ]).catch(e => { loading = null; throw e; });
  return loading;
}

export const PAGE_W = 1123, PAGE_H = 794;          // A4 paysage à 96 dpi

export async function pagesToPdf(pages, filename) {
  await ensureLibs();
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  for (let i = 0; i < pages.length; i++) {
    const canvas = await window.html2canvas(pages[i], {
      scale: 2, backgroundColor: '#ffffff', logging: false,
      width: PAGE_W, height: PAGE_H, windowWidth: PAGE_W, windowHeight: PAGE_H, scrollX: 0, scrollY: 0
    });
    if (i) pdf.addPage('a4', 'landscape');
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 297, 210, undefined, 'FAST');
  }
  pdf.save(filename);
}
