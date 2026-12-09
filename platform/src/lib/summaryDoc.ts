import { ExecutiveSummaryData } from '../hooks/useExecutiveSummary';

/**
 * Safe helper to ensure arrays are always defined
 */
const safeArray = <T>(arr: T[] | undefined | null): T[] => arr || [];

/**
 * Safe helper to ensure strings are always defined
 */
const safeString = (str: string | undefined | null): string => str || '';

/**
 * Escape HTML to prevent injection
 */
const escapeHtml = (text: string): string => {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
};

/**
 * Converts JSON summary data into clean HTML document structure
 */
export const buildInitialHtmlFromJson = (data: ExecutiveSummaryData): string => {
  try {
    const sections = [];

    // Release Overview Section
    sections.push(`
      <h2>Release Overview</h2>
      <p>${escapeHtml(safeString(data?.releaseOverview?.oneSentence))}</p>
      
      <h3>Themes</h3>
      <ul>
        ${safeArray(data?.releaseOverview?.themes).map(theme => `<li>${escapeHtml(theme)}</li>`).join('')}
      </ul>
      
      <h3>Value Narrative</h3>
      <p>${escapeHtml(safeString(data?.releaseOverview?.valueNarrative))}</p>
      
      <hr>
    `);

    // Ideal Customer Profile Section
    if (data?.idealCustomerProfile) {
      sections.push(`
        <h2>Ideal Customer Profile</h2>
        <p><strong>Industry:</strong> ${escapeHtml(safeString(data.idealCustomerProfile.industry))}</p>
        <p><strong>Size:</strong> ${escapeHtml(safeString(data.idealCustomerProfile.size))}</p>
        <p><strong>Region:</strong> ${escapeHtml(safeString(data.idealCustomerProfile.region))}</p>
        <p><strong>Maturity:</strong> ${escapeHtml(safeString(data.idealCustomerProfile.maturity))}</p>
        <p><strong>Positioning:</strong> ${escapeHtml(safeString(data.idealCustomerProfile.positioning))}</p>
        
        <hr>
      `);
    }

    // Personas & JTBD Section
    sections.push(`
      <h2>Personas & Jobs To Be Done</h2>
      ${safeArray(data?.personasAndJTBD).map(persona => `
        <h3>${escapeHtml(safeString(persona?.persona))}</h3>
        
        <h4>Primary Jobs To Be Done</h4>
        <ul>
          ${safeArray(persona?.primaryJobsToBeDone).map(job => `<li>${escapeHtml(job)}</li>`).join('')}
        </ul>
        
        <h4>Pains Relieved</h4>
        <ul>
          ${safeArray(persona?.painsRelieved).map(pain => `<li>${escapeHtml(pain)}</li>`).join('')}
        </ul>
        
        <h4>Proof Points We Should Show</h4>
        <ul>
          ${safeArray(persona?.proofPointsWeShouldShow).map(point => `<li>${escapeHtml(point)}</li>`).join('')}
        </ul>
      `).join('')}
      
      <hr>
    `);

    // Go-to-Market Angles Section
    sections.push(`
      <h2>Go-to-Market Angles</h2>
      
      <h3>Priority Motions</h3>
      <ul>
        ${safeArray(data?.goToMarketAngles?.priorityMotions).map(motion => `<li>${escapeHtml(motion)}</li>`).join('')}
      </ul>
      
      <h3>Launch Hooks</h3>
      <ul>
        ${safeArray(data?.goToMarketAngles?.launchHooks).map(hook => `<li>${escapeHtml(hook)}</li>`).join('')}
      </ul>
      
      <h3>Channels to Prioritise</h3>
      <ul>
        ${safeArray(data?.goToMarketAngles?.channelsToPrioritise).map(channel => `<li>${escapeHtml(channel)}</li>`).join('')}
      </ul>
      
      <h3>Suggested Assets</h3>
      <ul>
        ${safeArray(data?.goToMarketAngles?.suggestedAssets).map(asset => `<li>${escapeHtml(asset)}</li>`).join('')}
      </ul>
      
      <hr>
    `);

    // Launch Events Section
    if (data?.launchEvents && data.launchEvents.length > 0) {
      sections.push(`
        <h2>Launch Events</h2>
        ${safeArray(data.launchEvents).map(event => `
          <h3>${escapeHtml(safeString(event?.eventName))}</h3>
          <p><strong>Purpose:</strong> ${escapeHtml(safeString(event?.eventPurpose))}</p>
          <p><strong>Audience:</strong> ${escapeHtml(safeString(event?.audience))}</p>
        `).join('')}
        
        <hr>
      `);
    }

    // Risks, Assumptions & Dependencies Section
    sections.push(`
      <h2>Risks, Assumptions & Dependencies</h2>
      
      <h3>Risks</h3>
      <ul>
        ${safeArray(data?.risksAssumptionsDependencies?.risks).map(risk => `<li>${escapeHtml(risk)}</li>`).join('')}
      </ul>
      
      <h3>Assumptions</h3>
      <ul>
        ${safeArray(data?.risksAssumptionsDependencies?.assumptions).map(assumption => `<li>${escapeHtml(assumption)}</li>`).join('')}
      </ul>
      
      <h3>Dependencies</h3>
      <ul>
        ${safeArray(data?.risksAssumptionsDependencies?.dependencies).map(dep => `<li>${escapeHtml(dep)}</li>`).join('')}
      </ul>
    `);

    return sections.join('\n');
  } catch (error) {
    console.error('Error building HTML from JSON:', error);
    return `
      <h2>Executive Summary</h2>
      <p>Document content is being prepared...</p>
      <p><em>Please try regenerating the summary if this persists.</em></p>
    `;
  }
};

/**
 * Simple HTML to JSON parser for executive summary content
 */
export const parseHtmlToJson = (html: string): Partial<ExecutiveSummaryData> => {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    
    const result: Partial<ExecutiveSummaryData> = {
      releaseOverview: {
        oneSentence: '',
        themes: [],
        valueNarrative: ''
      },
      personasAndJTBD: [],
      idealCustomerProfile: {
        industry: '',
        size: '',
        region: '',
        maturity: '',
        positioning: ''
      },
      goToMarketAngles: {
        priorityMotions: [],
        launchHooks: [],
        channelsToPrioritise: [],
        suggestedAssets: []
      },
      launchEvents: [],
      risksAssumptionsDependencies: {
        risks: [],
        assumptions: [],
        dependencies: []
      }
    };

    // Helper function to extract text content from elements
    const getTextContent = (element: Element | null): string => {
      return element?.textContent?.trim() || '';
    };

    // Helper function to extract list items
    const getListItems = (container: Element, heading: string): string[] => {
      const headings = Array.from(container.querySelectorAll('h2, h3, h4'));
      const targetHeading = headings.find(h => h.textContent?.includes(heading));
      if (!targetHeading) return [];
      
      let nextElement = targetHeading.nextElementSibling;
      while (nextElement && nextElement.tagName !== 'UL') {
        nextElement = nextElement.nextElementSibling;
      }
      
      if (nextElement && nextElement.tagName === 'UL') {
        return Array.from(nextElement.querySelectorAll('li')).map(li => getTextContent(li));
      }
      return [];
    };

    // Extract Release Overview
    const releaseSection = doc.querySelector('h2');
    if (releaseSection && releaseSection.textContent?.includes('Release Overview')) {
      let currentElement = releaseSection.nextElementSibling;
      while (currentElement && currentElement.tagName !== 'HR') {
        if (currentElement.tagName === 'P' && !result.releaseOverview!.oneSentence) {
          result.releaseOverview!.oneSentence = getTextContent(currentElement);
        } else if (currentElement.tagName === 'H3') {
          if (currentElement.textContent?.includes('Themes')) {
            const ul = currentElement.nextElementSibling;
            if (ul && ul.tagName === 'UL') {
              result.releaseOverview!.themes = Array.from(ul.querySelectorAll('li')).map(li => getTextContent(li));
            }
          } else if (currentElement.textContent?.includes('Value Narrative')) {
            const p = currentElement.nextElementSibling;
            if (p && p.tagName === 'P') {
              result.releaseOverview!.valueNarrative = getTextContent(p);
            }
          }
        }
        currentElement = currentElement.nextElementSibling;
      }
    }

    // Extract Ideal Customer Profile
    const icpSection = Array.from(doc.querySelectorAll('h2')).find(h => h.textContent?.includes('Ideal Customer Profile'));
    if (icpSection) {
      let currentElement = icpSection.nextElementSibling;
      while (currentElement && currentElement.tagName !== 'HR') {
        if (currentElement.tagName === 'P') {
          const text = getTextContent(currentElement);
          if (text.includes('Industry:')) {
            result.idealCustomerProfile!.industry = text.replace(/.*Industry:\s*/, '');
          } else if (text.includes('Size:')) {
            result.idealCustomerProfile!.size = text.replace(/.*Size:\s*/, '');
          } else if (text.includes('Region:')) {
            result.idealCustomerProfile!.region = text.replace(/.*Region:\s*/, '');
          } else if (text.includes('Maturity:')) {
            result.idealCustomerProfile!.maturity = text.replace(/.*Maturity:\s*/, '');
          } else if (text.includes('Positioning:')) {
            result.idealCustomerProfile!.positioning = text.replace(/.*Positioning:\s*/, '');
          }
        }
        currentElement = currentElement.nextElementSibling;
      }
    }

    // Extract Personas & JTBD
    const personasSection = Array.from(doc.querySelectorAll('h2')).find(h => h.textContent?.includes('Personas'));
    if (personasSection) {
      const personas: Array<{
        persona: string;
        primaryJobsToBeDone: string[];
        painsRelieved: string[];
        proofPointsWeShouldShow: string[];
      }> = [];
      
      let currentElement = personasSection.nextElementSibling;
      let currentPersona: any = null;
      
      while (currentElement && currentElement.tagName !== 'HR') {
        if (currentElement.tagName === 'H3') {
          if (currentPersona) {
            personas.push(currentPersona);
          }
          currentPersona = {
            persona: getTextContent(currentElement),
            primaryJobsToBeDone: [],
            painsRelieved: [],
            proofPointsWeShouldShow: []
          };
        } else if (currentElement.tagName === 'H4' && currentPersona) {
          const heading = getTextContent(currentElement);
          const ul = currentElement.nextElementSibling;
          if (ul && ul.tagName === 'UL') {
            const items = Array.from(ul.querySelectorAll('li')).map(li => getTextContent(li));
            if (heading.includes('Jobs To Be Done')) {
              currentPersona.primaryJobsToBeDone = items;
            } else if (heading.includes('Pains Relieved')) {
              currentPersona.painsRelieved = items;
            } else if (heading.includes('Proof Points')) {
              currentPersona.proofPointsWeShouldShow = items;
            }
          }
        }
        currentElement = currentElement.nextElementSibling;
      }
      
      if (currentPersona) {
        personas.push(currentPersona);
      }
      
      result.personasAndJTBD = personas;
    }

    // Extract Go-to-Market Angles
    const gtmSection = Array.from(doc.querySelectorAll('h2')).find(h => h.textContent?.includes('Go-to-Market'));
    if (gtmSection) {
      result.goToMarketAngles!.priorityMotions = getListItems(gtmSection.parentElement!, 'Priority Motions');
      result.goToMarketAngles!.launchHooks = getListItems(gtmSection.parentElement!, 'Launch Hooks');
      result.goToMarketAngles!.channelsToPrioritise = getListItems(gtmSection.parentElement!, 'Channels to Prioritise');
      result.goToMarketAngles!.suggestedAssets = getListItems(gtmSection.parentElement!, 'Suggested Assets');
    }

    // Extract Launch Events
    const eventsSection = Array.from(doc.querySelectorAll('h2')).find(h => h.textContent?.includes('Launch Events'));
    if (eventsSection) {
      const events: Array<{ eventName: string; eventPurpose: string; audience: string; }> = [];
      let currentElement = eventsSection.nextElementSibling;
      let currentEvent: any = null;
      
      while (currentElement && currentElement.tagName !== 'HR') {
        if (currentElement.tagName === 'H3') {
          if (currentEvent) {
            events.push(currentEvent);
          }
          currentEvent = {
            eventName: getTextContent(currentElement),
            eventPurpose: '',
            audience: ''
          };
        } else if (currentElement.tagName === 'P' && currentEvent) {
          const text = getTextContent(currentElement);
          if (text.includes('Purpose:')) {
            currentEvent.eventPurpose = text.replace(/.*Purpose:\s*/, '');
          } else if (text.includes('Audience:')) {
            currentEvent.audience = text.replace(/.*Audience:\s*/, '');
          }
        }
        currentElement = currentElement.nextElementSibling;
      }
      
      if (currentEvent) {
        events.push(currentEvent);
      }
      
      result.launchEvents = events;
    }

    // Extract Risks, Assumptions & Dependencies
    const radSection = Array.from(doc.querySelectorAll('h2')).find(h => h.textContent?.includes('Risks'));
    if (radSection) {
      result.risksAssumptionsDependencies!.risks = getListItems(radSection.parentElement!, 'Risks');
      result.risksAssumptionsDependencies!.assumptions = getListItems(radSection.parentElement!, 'Assumptions');
      result.risksAssumptionsDependencies!.dependencies = getListItems(radSection.parentElement!, 'Dependencies');
    }

    return result;
  } catch (error) {
    console.error('Error parsing HTML to JSON:', error);
    return {};
  }
};