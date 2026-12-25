/** Subscriptions people often have, by kind. */
export const SERVICES: { title: string; names: string[] }[] = [
  { title: 'Watch', names: ['Netflix', 'Disney+', 'Prime Video', 'HBO Max', 'YouTube', 'Apple TV', 'Viu', 'iQIYI', 'WeTV', 'iWantTFC', 'Viva One', 'Crunchyroll', 'Bilibili', 'NBA', 'ESPN', 'MUBI', 'Twitch', 'Paramount+', 'Hulu', 'Peacock'] },
  { title: 'Listen', names: ['Spotify', 'Apple Music', 'YouTube Music', 'SoundCloud', 'Deezer', 'TIDAL', 'Audible'] },
  { title: 'AI', names: ['ChatGPT', 'Claude', 'Gemini', 'Perplexity', 'Grok'] },
  { title: 'Storage and work', names: ['Google One', 'iCloud+', 'Microsoft 365', 'Dropbox', 'OneDrive', 'Notion', 'Evernote', 'Goodnotes', 'Notability', 'Todoist', 'Trello', 'Zoom', 'Slack', 'Microsoft Teams', 'GitHub', 'Grammarly'] },
  { title: 'Photos and design', names: ['Canva', 'CapCut', 'Adobe Photoshop', 'Adobe Lightroom', 'Adobe Express', 'Adobe Acrobat', 'Figma', 'Picsart', 'InShot', 'VSCO'] },
  { title: 'Play', names: ['PlayStation', 'Xbox', 'Nintendo', 'Steam', 'Roblox', 'Discord'] },
  { title: 'Phone and internet', names: ['GlobeOne', 'Smart', 'DITO', 'Converge'] },
  { title: 'Shopping and food', names: ['Grab', 'foodpanda', 'Shopee', 'Lazada'] },
  { title: 'Learn and read', names: ['Duolingo', 'Coursera', 'Udemy', 'Skillshare', 'MasterClass', 'Quizlet', 'Babbel', 'Busuu', 'Blinkist', 'Kindle', 'Everand', 'Medium', 'Substack'] },
  { title: 'Social', names: ['LinkedIn', 'X', 'Telegram', 'Instagram', 'Facebook', 'Snapchat', 'Reddit', 'Patreon', 'Tinder', 'Bumble', 'Hinge'] },
  { title: 'Health', names: ['Strava', 'MyFitnessPal', 'Headspace', 'Calm', 'Flo', 'Garmin Connect'] },
  { title: 'Security and home', names: ['NordVPN', 'ExpressVPN', 'Surfshark', 'Proton VPN', 'NordPass', '1Password', 'Bitwarden', 'Dashlane', 'LastPass', 'Truecaller', 'Life360', 'Google Home'] },
];
export const POPULAR_SUBS = ['Netflix', 'Spotify', 'YouTube', 'Disney+', 'ChatGPT', 'Canva', 'Google One', 'iCloud+'];

/** For a service without a logo. */
export const SUB_ICONS = ['repeat', 'film', 'phone', 'laptop', 'cloud', 'heart', 'globe', 'gift'];
export const subIcon = (name: string) => (name === 'iCloud+' ? 'cloud' : 'repeat');
