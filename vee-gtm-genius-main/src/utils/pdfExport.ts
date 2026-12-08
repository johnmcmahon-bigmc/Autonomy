import { PositioningCanvasData } from '@/hooks/usePositioningCanvas';

export const exportCanvasToPDF = async (canvas: PositioningCanvasData, productName: string) => {
  // Create a simplified version for PDF export using the browser's print functionality
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    throw new Error('Unable to open print window. Please allow pop-ups and try again.');
  }

  const printContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Positioning Canvas - ${productName}</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #10141A; line-height: 1.6; }
        .container { max-width: 210mm; margin: 0 auto; padding: 20mm; }
        .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #C7C7DF; padding-bottom: 20px; }
        .title { font-size: 32px; font-weight: bold; color: #594CE8; margin-bottom: 8px; }
        .subtitle { font-size: 18px; color: #676597; }
        .section { margin-bottom: 30px; break-inside: avoid; }
        .section-title { font-size: 20px; font-weight: bold; color: #323052; margin-bottom: 15px; border-left: 4px solid #594CE8; padding-left: 12px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 15px; margin-bottom: 20px; }
        .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
        .field { background: #F8F8FF; border: 1px solid #C7C7DF; border-radius: 8px; padding: 12px; }
        .field-label { font-size: 12px; font-weight: 600; color: #676597; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px; }
        .field-value { font-size: 14px; color: #323052; word-wrap: break-word; }
        .argument { border: 2px dashed #C7C7DF; border-radius: 12px; padding: 20px; margin-bottom: 15px; background: #F8F8FF; }
        .argument-title { font-size: 16px; font-weight: bold; color: #323052; margin-bottom: 12px; }
        .list-item { background: white; border: 1px solid #C7C7DF; border-radius: 6px; padding: 8px 12px; margin-bottom: 6px; font-size: 13px; }
        .sub-problem { background: white; border: 1px solid #C7C7DF; border-radius: 6px; padding: 10px; margin-bottom: 8px; font-size: 13px; }
        .meta-info { margin-top: 40px; padding-top: 20px; border-top: 1px solid #C7C7DF; font-size: 12px; color: #676597; text-align: center; }
        @media print { 
          body { font-size: 12px; } 
          .container { max-width: 100%; margin: 0; padding: 15mm; }
          .section { page-break-inside: avoid; }
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 class="title">Positioning Canvas</h1>
          <p class="subtitle">${productName}</p>
        </div>

        <div class="section">
          <h2 class="section-title">Anchors</h2>
          <div class="grid">
            <div class="field">
              <div class="field-label">Category</div>
              <div class="field-value">${canvas.anchors.primary.category || 'Not specified'}</div>
            </div>
            <div class="field">
              <div class="field-label">Use Case</div>
              <div class="field-value">${canvas.anchors.primary.use_case || 'Not specified'}</div>
            </div>
            <div class="field">
              <div class="field-label">Alternative</div>
              <div class="field-value">${canvas.anchors.primary.alternative || 'Not specified'}</div>
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <div class="field-label">Company</div>
              <div class="field-value">${canvas.anchors.secondary.company || 'Not specified'}</div>
            </div>
            <div class="field">
              <div class="field-label">Persona</div>
              <div class="field-value">${canvas.anchors.secondary.persona || 'Not specified'}</div>
            </div>
          </div>
        </div>

        <div class="section">
          <h2 class="section-title">Problem</h2>
          <div class="field" style="margin-bottom: 15px;">
            <div class="field-label">Problem Summary</div>
            <div class="field-value">${canvas.problem.summary || 'Not specified'}</div>
          </div>
          ${canvas.problem.sub_problems.length > 0 ? `
            <div class="field-label" style="margin-bottom: 10px;">Sub-Problems</div>
            ${canvas.problem.sub_problems.map(sp => `
              <div class="sub-problem">${sp.text || 'Not specified'}</div>
            `).join('')}
          ` : ''}
        </div>

        <div class="section">
          <h2 class="section-title">Arguments</h2>
          ${canvas.arguments.length > 0 ? canvas.arguments.map((arg, index) => `
            <div class="argument">
              <div class="argument-title">Argument ${arg.label || (index + 1)}</div>
              <div class="grid-2" style="margin-bottom: 15px;">
                <div class="field">
                  <div class="field-label">Pillar</div>
                  <div class="field-value">${arg.pillar || 'Not specified'}</div>
                </div>
                <div class="field">
                  <div class="field-label">Sub-Problem Reference</div>
                  <div class="field-value">${canvas.problem.sub_problems.find(sp => sp.id === arg.sub_problem_ref)?.text || 'None'}</div>
                </div>
              </div>
              
              ${arg.capabilities.length > 0 ? `
                <div style="margin-bottom: 15px;">
                  <div class="field-label" style="margin-bottom: 8px;">Capabilities</div>
                  ${arg.capabilities.map(cap => `<div class="list-item">${cap}</div>`).join('')}
                </div>
              ` : ''}
              
              ${arg.features.length > 0 ? `
                <div style="margin-bottom: 15px;">
                  <div class="field-label" style="margin-bottom: 8px;">Features</div>
                  ${arg.features.map(feature => `<div class="list-item">${feature}</div>`).join('')}
                </div>
              ` : ''}
              
              ${arg.benefits.length > 0 ? `
                <div>
                  <div class="field-label" style="margin-bottom: 8px;">Benefits</div>
                  ${arg.benefits.map(benefit => `<div class="list-item">${benefit.text}</div>`).join('')}
                </div>
              ` : ''}
            </div>
          `).join('') : '<p style="color: #676597; font-style: italic;">No arguments defined yet.</p>'}
        </div>

        ${canvas.differentiation_summary ? `
          <div class="section">
            <h2 class="section-title">Differentiation Summary</h2>
            <div class="field">
              <div class="field-value">${canvas.differentiation_summary}</div>
            </div>
          </div>
        ` : ''}

        ${canvas.narratives && (canvas.narratives.one_liner || canvas.narratives.elevator_pitch || canvas.narratives.long_form) ? `
          <div class="section">
            <h2 class="section-title">Narratives</h2>
            ${canvas.narratives.one_liner ? `
              <div class="field" style="margin-bottom: 15px;">
                <div class="field-label">One-Liner</div>
                <div class="field-value">${canvas.narratives.one_liner}</div>
              </div>
            ` : ''}
            ${canvas.narratives.elevator_pitch ? `
              <div class="field" style="margin-bottom: 15px;">
                <div class="field-label">Elevator Pitch</div>
                <div class="field-value">${canvas.narratives.elevator_pitch}</div>
              </div>
            ` : ''}
            ${canvas.narratives.long_form ? `
              <div class="field">
                <div class="field-label">Long Form</div>
                <div class="field-value">${canvas.narratives.long_form}</div>
              </div>
            ` : ''}
          </div>
        ` : ''}

        <div class="meta-info">
          <p>Generated on ${new Date().toLocaleDateString()} • Version ${canvas.meta?.version || 1} • ${canvas.meta?.status || 'Draft'}</p>
        </div>
      </div>
    </body>
    </html>
  `;

  printWindow.document.write(printContent);
  printWindow.document.close();
  
  // Wait for content to load, then trigger print
  printWindow.onload = () => {
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };
};