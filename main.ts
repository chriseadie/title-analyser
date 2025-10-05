import express from "npm:express"
import cors from 'npm:cors'
import Sentiment from "npm:sentiment"
import axios from 'npm:axios'
import { analyzeTitleSentiment, extractVideoId } from "./modules.ts";

const app = express();
const sentiment = new Sentiment();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());


const techSentimentModifiers = {
  // Positive tech terms
  'innovative': 5,
  'breakthrough': 4,
  'premium': 3,
  'flagship': 3,
  'pro': 2,
  'upgrade': 2,
  'improved': 2,
  'faster': 2,
  'powerful': 3,
  'sleek': 2,
  'cutting-edge': 4,
  'revolutionary': 4,
  'game-changer': 4,
  'best': 3,
  'amazing': 3,
  'incredible': 3,
  'perfect': 3,
  'excellent': 3,
  
  // Negative tech terms
  'overpriced': -3,
  'expensive': -2,
  'disappointing': -3,
  'flawed': -2,
  'buggy': -3,
  'slow': -2,
  'outdated': -2,
  'mediocre': -2,
  'worst': -4,
  'terrible': -4,
  'awful': -4,
  'broken': -3,
  'useless': -3,
  'waste': -2,
  "nightmare":-5,
  
  // Neutral but contextually important
  'review': 0,
  'unboxing': 1,
  'first-look': 1,
  'hands-on': 1,
  'comparison': 0,
  'vs': 0,
  'versus': 0,
  'leaked': -1,
  'rumor': -1,
  'confirmed': 1
};

sentiment.registerLanguage('en', {
  labels: { ...sentiment.labels, ...techSentimentModifiers }
});


app.get('/health', (req:any, res:any) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.post('/analyze/title', (req:any, res:any) => {
  try {
    const { title } = req.body;
    
    if (!title) {
      return res.status(400).json({ error: 'Title is required' });
    }
    
    const analysis = analyzeTitleSentiment(sentiment,title);
    
    res.json({
      success: true,
      title,
      analysis,
      timestamp: new Date().toISOString()
    });
  } catch (error:any) {
    res.status(500).json({ 
      success: false, 
      error: 'Analysis failed', 
      message: error.message 
    });
  }
});

app.post('/analyze/youtube', async (req:any, res:any) => {
  try {
    const { url, apiKey } = req.body;
    
    if (!url) {
      return res.status(400).json({ error: 'YouTube URL is required' });
    }
    
    const videoId = extractVideoId(url);
    if (!videoId) {
      return res.status(400).json({ error: 'Invalid YouTube URL' });
    }
    
    // If API key provided, fetch video details
    let videoData = null;
    if (apiKey) {
      try {
        const response = await axios.get(`https://www.googleapis.com/youtube/v3/videos`, {
          params: {
            part: 'snippet,statistics',
            id: videoId,
            key: apiKey
          }
        });
        
        if (response.data.items && response.data.items.length > 0) {
          videoData = response.data.items[0];
        }
      } catch (apiError:any) {
        console.error('YouTube API error:', apiError.message);
      }
    }
    
    // If we have video data, analyze the title
    if (videoData) {
      const title = videoData.snippet.title;
      const analysis = analyzeTitleSentiment(sentiment,title);
      
      res.json({
        success: true,
        videoId,
        title,
        analysis,
        metadata: {
          channelTitle: videoData.snippet.channelTitle,
          publishedAt: videoData.snippet.publishedAt,
          viewCount: videoData.statistics.viewCount,
          likeCount: videoData.statistics.likeCount
        },
        timestamp: new Date().toISOString()
      });
    } else {
      // Return video ID for manual title input
      res.json({
        success: true,
        videoId,
        message: 'Video ID extracted. Provide title manually or include YouTube API key for automatic analysis.',
        timestamp: new Date().toISOString()
      });
    }
  } catch (error:any) {
    res.status(500).json({ 
      success: false, 
      error: 'Analysis failed', 
      message: error.message 
    });
  }
});

// Batch analyze multiple titles
app.post('/analyze/batch', (req:any, res:any) => {
  try {
    const { titles } = req.body;
    
    if (!titles || !Array.isArray(titles)) {
      return res.status(400).json({ error: 'Titles array is required' });
    }
    
    const results = titles.map(title => ({
      title,
      analysis: analyzeTitleSentiment(sentiment,title)
    }));
    
    // Calculate aggregate statistics
    const scores = results.map(r => r.analysis.score);
    const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
    const positiveCount = results.filter(r => r.analysis.category === 'positive').length;
    const negativeCount = results.filter(r => r.analysis.category === 'negative').length;
    const neutralCount = results.filter(r => r.analysis.category === 'neutral').length;
    
    res.json({
      success: true,
      results,
      summary: {
        totalAnalyzed: titles.length,
        averageScore: Math.round(avgScore * 100) / 100,
        distribution: {
          positive: positiveCount,
          negative: negativeCount,
          neutral: neutralCount
        }
      },
      timestamp: new Date().toISOString()
    });
  } catch (error:any) {
    res.status(500).json({ 
      success: false, 
      error: 'Batch analysis failed', 
      message: error.message 
    });
  }
});


// Start server
app.listen(PORT, () => {
  console.log(`YouTube Tech Title Sentiment Analyzer running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});