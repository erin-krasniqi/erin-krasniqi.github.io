// Keep the section and experiment links people saved from the first site.
const oldLinks = {
  work:'#articles', research:'#articles', projects:'#software', about:'#personal',
  magic:'articles/global-nonlocal-magic/', 'answer-key-1':'articles/who-writes-the-answer-key/#v1',
  'answer-key-2':'articles/who-writes-the-answer-key/', 'open-source':'#software',
  'er-epr':'#home', artemis:'#software', kepler:'#software', noether:'#software',
  study:'#software', telescope:'#software'
};
function followOldLink() {
  const name = location.hash.slice(1);
  if (Object.hasOwn(oldLinks,name)) location.replace(oldLinks[name]);
}
followOldLink();
window.addEventListener('hashchange',followOldLink);
