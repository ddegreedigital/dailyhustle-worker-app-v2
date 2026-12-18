// Reward table for job categories and subcategories.
// These are the amounts a worker is paid per approved task; employers are
// charged this plus the platform fee. Keep in sync with the same file in
// the advertiser frontend, which prices campaigns from it.
export const pricingData = {
  "Affiliate Rewards": {
    "Top of Form (Pay Per Lead)": 500,
    "Mobile App Invites": 500,
    "Course Sale": 2500,
    "Software Sales": 2000,
    "Cashback Sale": 1000
  },
  "App Download": {
    "Mobile Gameplay": 1000,
    "Blogpost App Review": 1500,
    "Mobile App Download": 150,
    "Mobile App Sign Up & Review": 150,
    "Mobile App Download & Sign Up + Deposit": 250,
    "Mobile App Download, KYC Sign Up & Additional Task": 350,
    "Mobile Web Sign-Up": 100,
    "Mobile Web Sign-Up & Deposit": 250
  },
  "Bank Account Opening & App Download (Special)": {
    "Account Opening Mobile Download & Signup": 150,
    "Account Opening Form Download & Signup + Deposit": 250,
    "Account Opening Mobile Download & Signup + Deposit": 250
  },
  "Artist Engagement": {
    "Spotify Follow": 20,
    "Shazam Music": 15,
    "Shazam Follow": 15,
    "Boomplay Follow": 15,
    "AudioMack Follow": 20,
    "AudioMack Favorite": 15,
    "Boomplay Favourite": 15,
    "AudioMack Comment": 15,
    "Shazam Song & Follow Artist": 20,
    "Spotify Follow & Save playlist": 30,
    "Boomplay Favorite & Comment": 25,
    "AudioMack Favorite & Comment": 30,
    "Boomplay Follow, Favorite & Comment": 30,
    "AudioMack Follow, Favorite & Comment": 30
  },
  "Content Rewards": {
    "UGC Content": 1000,
    "Reaction Video": 1500,
    "Fanpage With 10 Posts": 500,
    "Fanpage With 50 Posts": 2000,
    "Fanpage With 100 Posts": 5000,
    "Create a Meme Series (10 Slides)": 2500,
    "Public Reaction (Street Interview)": 10000,
    "Behind-the-Scenes or Explainer Edit": 5000,
    "UGC Content with 10K Views": 5000,
    "UGC Content with 50K Views": 15000,
    "UGC Content with 100K+ Views": 40000
  },
  "Discord": {
    "Like/React": 15,
    "Join Server": 35,
    "Join Channel": 30
  },
  "Facebook": {
    "Like": 10,
    "Share": 10,
    "Follow": 10,
    "Comment": 10,
    "Add Friend": 20,
    "Join Group": 25,
    "Like & Comment": 15,
    "Share & Comment": 25,
    "Post On Facebook": 50,
    "Like, Share & Comment": 30,
    "Follow Page & Like Post": 15,
    "Reel Comment": 10,
    "Reel Like": 10,
    "Reel Share": 10,
    "Reel Like & Share": 15
  },
  "Instagram": {
    "Like": 10,
    "Save": 10,
    "Follow": 10,
    "Comment": 10,
    "Follow & Like": 15,
    "Like & Comment": 15,
    "Live Engagement": 30,
    "Repost To Insta-feed": 30,
    "Repost To Insta-Story": 30,
    "Like, Comment & Save": 15,
    "Watch Video & Comment": 20,
    "Like, Comment & Comment Likes + Reply": 20,
    "Reel Comment": 10,
    "Reel Like": 10,
    "Reel Share": 10,
    "Reel Like & Share": 15
  },
  "LinkedIn": {
    "Like": 10,
    "Repost": 10,
    "Connect": 10,
    "Comment": 10,
    "Follow & Like": 15,
    "Follow, Like & Comment": 20
  },
  "Online Vote": {
    "Website Vote": 30,
    "Facebook Vote": 30,
    "Sign Up & Vote": 65,
    "Instagram Post Vote": 30,
    "Vote & Email Confirmation": 50,
    "Paid Vote": 250,
    "Vote Via SMS": 100,
    "Complex Vote (Multiple Survey, Email, Phone Verification)": 159
  },
  "Review": {
    "Facebook Page": 100,
    "Google Review": 100,
    "Facebook Review": 100,
    "Trust Pilot Review": 100
  },
  "Sign Up": {
    "Forum Sign Up": 55,
    "Quick Email Sign Up": 50,
    "Sign Up & Submit KYC": 200,
    "Detailed Sign Up": 150,
    "Sign Up + Additional Task": 150,
    "Sign Up + Deposit": 350,
    "Verify Email & Mobile Number": 150
  },
  "Snapchat": {
    "View All Stories (Public Only)": 30,
    "Snapchat Follow/Subscribe": 15
  },
  "Stream Music": {
    "Stream on Boomplay & Share": 35,
    "Stream Music on Spotify & Share": 35,
    "Stream Music on Apple Music & Share": 40,
    "Stream on AudioMack & Share": 35,
    "Stream on YouTube Music & Share": 35,
    "Stream Music on Tidal & Share": 35,
    "Stream on Deezer & Share": 35
  },
  "Survey": {
    "10 Questions": 100,
    "20 Questions": 150,
    "30 Questions": 200,
    "40 Questions": 300,
    "50 Questions": 400,
    "100 Questions": 800,
    "500 Questions": 4000,
    "1000 Questions": 7000
  },
  "Telegram": {
    "Bot Join": 25,
    "Group Join": 30,
    "Simple Air Drop": 45,
    "Complex Air Drop": 60
  },
  "Threads": {
    "Like": 10,
    "Quote": 50,
    "Follow": 10,
    "Repost": 30,
    "Comment": 10,
    "Like & Comment": 15,
    "Follow, Like & Comment": 25
  },
  "Tiktok": {
    "Like": 10,
    "Follow": 10,
    "Comment": 10,
    "Like & Share": 25,
    "Like & Comment": 15,
    "Follow, Like & Comment": 25
  },
  "Twitter [X]": {
    "Vote": 15,
    "Like": 10,
    "Tweet": 30,
    "Follow": 10,
    "Retweet": 10,
    "Follow & Like": 15,
    "Reply (Tweet)": 20,
    "Retweet & Like": 15,
    "Retweet & Reply": 30,
    "Follow & Retweet": 20,
    "Retweet, Like & Reply": 35,
    "Follow, Like & Retweet": 30,
    "Vote On Twitter & Reply": 15
  },
  "FMCG": {
    "Shelf Check": 600,
    "Price Check": 400,
    "Out-of-Stock Alert": 300,
    "Display & Promo Check": 400,
    "Outlet Mapping": 400,
    "Competitor Watch": 500,
    "Expiry & Quality Check": 400,
    "Retailer Activation": 800,
    "Buy & Earn": 100,
    "Taste & Rate": 300,
    "Consumer Survey": 150,
    "Recipe & Usage Post": 1500
  },
  "Data Labelling": {
    "Image tagging (10 images)": 200,
    "Bounding boxes (10 images)": 600,
    "Sentiment labels (20 texts)": 250
  },
  "Audio Transcription": {
    "1-minute clip": 400,
    "5-minute clip": 2000
  },
  "Translation": {
    "Short text (100 words)": 1500,
    "Long text (500 words)": 7000
  },
  "Voice & AI Data": {
    "Read 20 sentences aloud": 800,
    "Record 10 local phrases": 500
  },
  "Local Data Collection": {
    "Storefront photo with location": 400,
    "Price check at a shop": 400
  },
  "App & Website Testing": {
    "Find bugs (30 minutes)": 3000,
    "Usability test with screen recording": 5000
  },
  "Mystery Shopping": {
    "Visit and report": 5000,
    "Phone call and report": 1500
  },
  "Lead Research": {
    "Verify 10 business contacts": 500,
    "Find 20 public business contacts": 1000
  },
  "Content Moderation": {
    "Review 50 posts": 700
  },
  "UGC": {
    "UGC Photo": 3000,
    "UGC Video": 2500,
    "UGC Photo + Video": 5000
  },
  "Video Watch Time": {
    "Watch Video 3 Mins": 30,
    "Watch Video 6 Mins": 55,
    "Watch Video 9 Mins": 80,
    "Watch Video 20 Minutes": 200,
    "Watch Video 3 Mins, Like, Share & Comment": 50,
    "Watch Video 6 Mins, Like, Share & Comment": 75,
    "Watch Video 9 Mins, Like, Share & Comment": 100
  },
  "Website": {
    "Visit Webpage Only": 15,
    "Blog Visit, Comment & Share": 40,
    "Website Visit & Search Keyword": 15,
    "Website Visit, Search Keyword + Click": 20,
    "Website Visit, Search Keyword + 2 Clicks": 25,
    "Google Search Keyword + Visit Website": 40
  },
  "Whatsapp": {
    "Join groups": 20,
    "Repost status": 20,
    "Save Contact": 15,
    "Follow Channel": 15,
    "Post Picture on Status": 15,
    "Post Video on Status": 20,
    "Use Picture as DM": 25,
    "Use Animation as DM": 25,
    "Repost status with 10 views": 10,
    "Repost status with 25 views": 20,
    "Repost status with 50 views": 25,
    "Repost status with 100 views": 70,
    "Repost status with 200 views": 100,
    "Repost status with 500 views": 200,
    "Repost status with 1000 views": 600
  },
  "Youtube": {
    "Subscribe": 15,
    "Comment": 15,
    "Watch Video 3 Mins": 20,
    "Watch Video 6 Mins": 30,
    "Watch Video 9 Mins": 50,
    "Watch Video 20 Minutes": 100,
    "Watch Video 3 Mins, Like, Share & Comment": 35,
    "Watch Video 6 Mins, Like, Share & Comment": 45,
    "Watch Video 9 Mins, Like, Share & Comment": 65,
    "Like": 10,
    "Share": 10,
    "Like & Comment": 15,
    "Like & Share": 15,
    "Like, Comment & Share": 20,
    "Any 2 Video Task (Specify in Title)": 30
  },
  "TikTok Reward Task": {
    "Dance Challenge": 3500,
    "Create Content Reward": 3500
  }
};

// Helper function to get the worker reward for a category and subcategory
export const getPrice = (category, subCategory) => {
  if (!category || !subCategory) return null;
  return pricingData[category]?.[subCategory] || null;
};

// Flattened view for the worker-facing "Task Categories & Rewards" table.
export const rewardCategories = Object.entries(pricingData).map(
  ([category, tasks]) => {
    const amounts = Object.values(tasks);
    return {
      category,
      tasks: Object.entries(tasks).map(([name, reward]) => ({ name, reward })),
      minReward: Math.min(...amounts),
      maxReward: Math.max(...amounts),
      count: amounts.length,
    };
  },
);
