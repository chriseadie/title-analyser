import Sentiment from "npm:sentiment"


export function extractVideoId(url:string) {
  const regex = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

export function analyzeClickbait(title:string) {
  const clickbaitIndicators = [
    /[A-Z]{3,}/g, // Excessive caps
    /\!{2,}/g, // Multiple exclamation marks
    /\?{2,}/g, // Multiple question marks
    /\b(SHOCKING|AMAZING|INCREDIBLE|UNBELIEVABLE|INSANE)\b/gi,
    /\b(YOU WON'T BELIEVE|MUST SEE|WATCH THIS)\b/gi
  ];
  
  let clickbaitScore = 0;
  clickbaitIndicators.forEach(pattern => {
    const matches = title.match(pattern);
    if (matches) clickbaitScore += matches.length;
  });
  
  return {
    score: Math.min(clickbaitScore, 5), // Cap at 5
    level: clickbaitScore === 0 ? 'low' : clickbaitScore <= 2 ? 'medium' : 'high'
  };
}

export function detectTechContext(title:string) {
  const techBrands = [
    'apple', 'iphone', 'ipad', 'macbook', 'airpods',
    'samsung', 'galaxy', 'android',
    'google', 'pixel', 'chrome',
    'microsoft', 'windows', 'surface', 'xbox',
    'nvidia', 'amd', 'intel',
    'sony', 'playstation', 'ps5',
    'nintendo', 'switch',
    'tesla', 'spacex'
  ];
  
  const lowerTitle = title.toLowerCase();
  const foundBrands = techBrands.filter(brand => lowerTitle.includes(brand));
  
  return {
    brands: foundBrands,
    isTechProduct: foundBrands.length > 0
  };
}

export function analyzeTitleSentiment(sentiment:Sentiment,title:string) {
  const result = sentiment.analyze(title);
  const clickbait = analyzeClickbait(title);
  const techContext = detectTechContext(title);
  
  // Normalize score to -1 to 1 range
  let normalizedScore = result.score / Math.max(result.tokens.length, 1);
  normalizedScore = Math.max(-1, Math.min(1, normalizedScore));
  
  // Adjust score based on tech context
  if (techContext.isTechProduct) {
    // Tech products often have more neutral language, so we might boost slightly positive sentiment
    if (normalizedScore > 0) {
      normalizedScore *= 1.1;
    }
  }
  
  // Determine sentiment category
  let category;
  if (normalizedScore > 0.1) category = 'positive';
  else if (normalizedScore < -0.1) category = 'negative';
  else category = 'neutral';
  
  return {
    score: Math.round(normalizedScore * 100) / 100, // Round to 2 decimals
    category,
    confidence: Math.abs(normalizedScore),
    details: {
      comparative: result.comparative,
      tokenCount: result.tokens.length,
      positiveWords: result.positive,
      negativeWords: result.negative,
      clickbait,
      techContext
    }
  };
}