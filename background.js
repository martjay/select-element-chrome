// background.js

// Listen for the extension icon click
chrome.action.onClicked.addListener((tab) => {
  // Send a message to the active tab to toggle the selector
  if (tab.id) {
    chrome.tabs.sendMessage(tab.id, { action: "toggle" }).then((response) => {
      updateBadge(tab.id, response.isActive);
    }).catch((err) => {
       // If the content script is not ready or page prevents injection (e.g. chrome:// URLs)
       console.log("Could not send message to tab: " + err);
    });
  }
});

// Function to update the badge text
function updateBadge(tabId, isActive) {
  const text = isActive ? "ON" : "";
  chrome.action.setBadgeText({ tabId: tabId, text: text });
  chrome.action.setBadgeBackgroundColor({ tabId: tabId, color: "#00FF00" }); // Green for ON
}

// Listen for messages from content script (in case page reloads or state changes internally)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "updateState" && sender.tab) {
    updateBadge(sender.tab.id, message.isActive);
  }
});
