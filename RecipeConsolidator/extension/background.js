// Clicking the button reads the recipe on the open tab (only that tab, only
// when clicked: activeTab) and opens the Consolidator with it filled in. The
// recipe travels after the # in the address, which isn't sent to any server.
// Chrome loads rc-grab.js here; Firefox lists it in the manifest.
if (typeof importScripts === 'function' && typeof rcGrabRecipe === 'undefined') importScripts('rc-grab.js')

const say = (tabId, text) =>
  chrome.scripting.executeScript({ target: { tabId }, func: (t) => alert(t), args: [text] }).catch(() => {})

chrome.action.onClicked.addListener(async (tab) => {
  try {
    const [first] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: rcGrabRecipe })
    const recipe = first?.result
    if (!recipe || recipe.error) return say(tab.id, recipe?.error || 'Couldn’t read this page.')
    await chrome.tabs.create({ url: rcSendLink(recipe), index: tab.index + 1 })
  } catch {
    // Browser pages (settings, the web store) can't be read
    say(tab.id, 'This page can’t be read. Try it on a recipe page.')
  }
})
