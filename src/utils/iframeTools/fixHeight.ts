/**
 * Iframe Height Fix Module
 * 
 * This module provides functions to initialize iframe content for proper height calculation
 * and navigation handling. Functions accept document and window as parameters to work
 * with the iframe's browsing context.
 */

/**
 * Calculate document height using multiple measurements
 */
function getDocHeight(doc: Document): number {
  let referenceHeight = 0;
  const bottomElement = doc.getElementById("__mdx_iframe_bottom_element");
  
  if (bottomElement) {
    referenceHeight = Math.round(bottomElement.getBoundingClientRect().bottom);
  }
  
  // Use multiple height measurements for accuracy
  const scrollHeight = doc.body.scrollHeight;
  const offsetHeight = doc.body.offsetHeight;
  const clientHeight = doc.body.clientHeight;
  const documentHeight = doc.documentElement.scrollHeight;
  
  console.debug(
    `scrollHeight:${scrollHeight} offsetHeight:${offsetHeight} clientHeight:${clientHeight} documentHeight:${documentHeight} referenceHeight:${referenceHeight}`
  );
  let finalHeight = referenceHeight;
  if (referenceHeight < 16) {
    finalHeight = Math.max(referenceHeight, documentHeight, scrollHeight);
  }
  return finalHeight;
}


/**
 * Fix body height and notify parent
 */
function fixHeight(iframe: HTMLIFrameElement): void {
  const height = getDocHeight(iframe.contentDocument as Document) + 16;
  // Not smaller than what the user asked for with showAllContent
  iframe.style.height = Math.max(height, Number(iframe.dataset.minHeight ?? 0)) + "px";

  // The bottom element can be above the real end of the entry (margins, floating parts): add the rest.
  // If there is as much again afterwards, the content takes its height from the iframe. It would
  // grow forever, so leave it as it was; the button under the entry can still show the rest.
  const root = iframe.contentDocument?.documentElement;
  const rest = root && root.clientHeight ? root.scrollHeight - root.clientHeight : 0;
  if (root && rest > 0) {
    const before = iframe.style.height;
    iframe.style.height = iframe.offsetHeight + rest + "px";
    if (hasContentBelow(iframe)) {
      iframe.style.height = before;
      iframe.dataset.followsFrame = "1";
    }
  }
}

/** Whether part of the content is below the bottom edge of the iframe */
export function hasContentBelow(iframe: HTMLIFrameElement): boolean {
  const root = iframe.contentDocument?.documentElement;
  // A collapsed entry has no height
  if (!root || !root.clientHeight) return false;
  return root.scrollHeight - root.clientHeight > 4;
}

/** Make the iframe as high as its content */
export function showAllContent(iframe: HTMLIFrameElement): void {
  const root = iframe.contentDocument?.documentElement;
  if (!root) return;
  const scrollbar = iframe.clientHeight - root.clientHeight;
  iframe.dataset.minHeight = String(root.scrollHeight + scrollbar);
  fixHeight(iframe);
}

/** Call onChange when the size or content of a loaded entry changes, which may be long after it was loaded */
export function observeContentBelow(iframe: HTMLIFrameElement, onChange: () => void): () => void {
  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc?.body || !win) return () => {};
  const handleResourceLoad = () => {
    fixHeight(iframe);
    onChange();
  };
  // Entries that are built by a script or styled late get higher after the first measurement
  const handleChange = () => {
    if (!iframe.dataset.followsFrame && hasContentBelow(iframe)) {
      fixHeight(iframe);
    }
    onChange();
  };
  let width = win.innerWidth;
  const handleResize = () => {
    // Lines wrap anew when the width changes
    if (win.innerWidth !== width) {
      width = win.innerWidth;
      delete iframe.dataset.minHeight;
      delete iframe.dataset.followsFrame;
      fixHeight(iframe);
    }
    handleChange();
  };
  const resizeObserver = new ResizeObserver(handleChange);
  resizeObserver.observe(doc.documentElement);
  resizeObserver.observe(doc.body);
  const mutationObserver = new MutationObserver(handleChange);
  mutationObserver.observe(doc.body, { attributes: true, childList: true, characterData: true, subtree: true });
  doc.addEventListener('load', handleResourceLoad, true);   // images, styles
  win.addEventListener('resize', handleResize);
  handleChange();
  return () => {
    resizeObserver.disconnect();
    mutationObserver.disconnect();
    doc.removeEventListener('load', handleResourceLoad, true);
    win.removeEventListener('resize', handleResize);
  };
}

/**
 * Setup DOM change observation using MutationObserver or fallback
 */
function setupObserveDOMChange(iframe: HTMLIFrameElement): void {
  console.debug("Setup observer");
  if (iframe && iframe.contentDocument && iframe.contentDocument.body) {
    if (typeof MutationObserver !== 'undefined') {
      let mutationsObserver = new MutationObserver(function(_mutations: MutationRecord[], _observer: MutationObserver) {
        console.debug("DOM change detected by MutationObserver");
        fixHeight(iframe);
      });
      let mutationObserverOption = {
        attributes: true,
        childList: true,
        characterData: true,
        subtree: true
      };
      mutationsObserver.observe(iframe.contentDocument.body, mutationObserverOption);
    } else {
      // Fallback for older browsers
      iframe.contentDocument?.addEventListener('DOMSubtreeModified', function() {
        console.debug("DOM change detected by DOMSubtreeModified event");
        fixHeight(iframe);
      } as EventListener);
    }
  }
}

/**
 * Setup ResizeObserver for body size changes
 * @deprecated Reserved for future use
 */
// @ts-ignore - Reserved for future use
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function _setupObserver(iframe: HTMLIFrameElement): void {
    // ResizeObserver for body size changes
    console.debug("Setting up ResizeObserver");
    const observer = new ResizeObserver(() => {
      console.debug("ResizeObserver triggered");
      fixHeight(iframe);
    });
    
    observer.observe(iframe.contentDocument?.body as Element);
    // Also observe document element for comprehensive coverage
    observer.observe(iframe.contentDocument?.documentElement as Element);
  }

/**
 * Initialize iframe content for height tracking and navigation
 * 
    * @param iframe - The iframe element
 */
export function fixHeightSetup(
  iframe: HTMLIFrameElement,
): void {
  console.debug("Initializing iframe fixHeight");
  
  // Immediate height calculation
  fixHeight(iframe);
  
  // Setup observers for dynamic content changes
  // Use shorter delay for better responsiveness
  setTimeout(function() {
    setupObserveDOMChange(iframe);
    //setupObserver(iframe);
    console.debug("All observers setup completed");
  }, 500);  
}