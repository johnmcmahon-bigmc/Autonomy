interface ICPDataLike {
  firmographics: {
    company_sizes: string[];
    revenue_ranges: string[];
    industries: string[];
    regions: string[];
    business_models: string[];
  };
  technographics: {
    tech_stack: string[];
    maturity_level: string;
    integration_requirements: string[];
  };
  psychographics: {
    pain_points: string[];
    goals: string[];
    decision_factors: string[];
  };
  buying_process: {
    committee?: string[];
    triggers?: string[];
    disqualifiers?: string[];
  };
}

const escape = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const listSection = (label: string, items: string[] | undefined): string => {
  if (!items || items.length === 0) return '';
  return `
    <div class="field">
      <div class="field-label">${label}</div>
      <div class="field-value">${items.map(escape).join(', ')}</div>
    </div>
  `;
};

export const exportICPToPDF = async (
  data: ICPDataLike,
  icpName: string,
  productName?: string,
): Promise<void> => {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    throw new Error('Unable to open print window. Please allow pop-ups and try again.');
  }

  const sections: string[] = [];

  const firm = [
    listSection('Company size', data.firmographics.company_sizes),
    listSection('Revenue', data.firmographics.revenue_ranges),
    listSection('Industry', data.firmographics.industries),
    listSection('Regions', data.firmographics.regions),
    listSection('Business model', data.firmographics.business_models),
  ].filter(Boolean);
  if (firm.length) {
    sections.push(`
      <div class="section">
        <h2 class="section-title">Firmographics</h2>
        <div class="grid">${firm.join('')}</div>
      </div>
    `);
  }

  const tech = [
    listSection('Tech stack', data.technographics.tech_stack),
    data.technographics.maturity_level
      ? listSection('Maturity', [data.technographics.maturity_level])
      : '',
    listSection('Integration requirements', data.technographics.integration_requirements),
  ].filter(Boolean);
  if (tech.length) {
    sections.push(`
      <div class="section">
        <h2 class="section-title">Technographics</h2>
        <div class="grid">${tech.join('')}</div>
      </div>
    `);
  }

  const psy = [
    listSection('Pain points', data.psychographics.pain_points),
    listSection('Goals', data.psychographics.goals),
    listSection('Decision drivers', data.psychographics.decision_factors),
  ].filter(Boolean);
  if (psy.length) {
    sections.push(`
      <div class="section">
        <h2 class="section-title">Pain &amp; Motivation</h2>
        <div class="grid">${psy.join('')}</div>
      </div>
    `);
  }

  const buying = [
    listSection('Buying committee', data.buying_process.committee),
    listSection('Buying triggers', data.buying_process.triggers),
    listSection('Disqualification criteria', data.buying_process.disqualifiers),
  ].filter(Boolean);
  if (buying.length) {
    sections.push(`
      <div class="section">
        <h2 class="section-title">Buying Process</h2>
        <div class="grid">${buying.join('')}</div>
      </div>
    `);
  }

  const body =
    sections.length > 0
      ? sections.join('')
      : `<div class="section"><p class="field-value">No ICP data yet — start filling out the dimensions on the ICP page.</p></div>`;

  const printContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Ideal Customer Profile - ${escape(icpName)}</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #10141A; line-height: 1.6; }
        .container { max-width: 210mm; margin: 0 auto; padding: 20mm; }
        .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #C7C7DF; padding-bottom: 20px; }
        .title { font-size: 32px; font-weight: bold; color: #594CE8; margin-bottom: 8px; }
        .subtitle { font-size: 18px; color: #676597; }
        .section { margin-bottom: 30px; break-inside: avoid; }
        .section-title { font-size: 20px; font-weight: bold; color: #323052; margin-bottom: 15px; border-left: 4px solid #594CE8; padding-left: 12px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 20px; }
        .field { background: #F8F8FF; border: 1px solid #C7C7DF; border-radius: 8px; padding: 12px; }
        .field-label { font-size: 12px; font-weight: 600; color: #676597; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px; }
        .field-value { font-size: 14px; color: #323052; word-wrap: break-word; }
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
          <h1 class="title">Ideal Customer Profile</h1>
          <p class="subtitle">${escape(icpName)}${productName ? ` · ${escape(productName)}` : ''}</p>
        </div>
        ${body}
        <div class="meta-info">Generated ${new Date().toLocaleString()}</div>
      </div>
      <script>window.onload = () => { window.print(); };</script>
    </body>
    </html>
  `;

  printWindow.document.write(printContent);
  printWindow.document.close();
};
