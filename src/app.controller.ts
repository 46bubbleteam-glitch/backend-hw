// src/app.controller.ts
import {
  Controller,
  Get,
  Query,
  Res,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { catchError, firstValueFrom } from 'rxjs';

@Controller()
export class AppController {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  // 🏠 Главная страница с формой и отображением картинок
  @Get()
  getHomePage(@Res() res: Response) {
    const html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
        <title>ArtSearch Proxy</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            max-width: 1440px;
            margin: 30px auto;
            padding: 0 15px;
            background-color: #fafafa;
            color: #333;
          }
          h1 {
            text-align: center;
            color: #4a154b;
            margin-bottom: 25px;
          }
          .search-box {
            display: flex;
            gap: 10px;
            margin-bottom: 30px;
            justify-content: center;
          }
          input {
            width: 300px;
            padding: 12px;
            font-size: 16px;
            border: 1px solid #ccc;
            border-radius: 8px;
            outline: none;
          }
          button {
            padding: 12px 24px;
            font-size: 16px;
            background: #4a154b;
            color: white;
            border: none;
            border-radius: 8px;
            cursor: pointer;
            transition: background 0.2s;
          }
          button:hover {
            background: #6a257b;
          }
          #results {
            margin-top: 20px;
          }
          .results-header {
            margin-bottom: 20px;
            text-align: center;
            font-size: 1.2rem;
            color: #2d3748;
          }
          .artworks-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
            gap: 20px;
          }
          .artwork-card {
            background: white;
            border-radius: 10px;
            overflow: hidden;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            transition: transform 0.2s;
          }
          .artwork-card:hover {
            transform: translateY(-4px);
          }
          .artwork-image {
            width: 100%;
            height: 220px;
            object-fit: cover;
            background-color: #f0f0f0;
          }
          .artwork-title {
            padding: 10px;
            font-size: 0.9rem;
            text-align: center;
            word-break: break-word;
          }
          .error {
            color: #e53e3e;
            text-align: center;
            margin-top: 20px;
          }
          .loading {
            text-align: center;
            margin-top: 20px;
            color: #718096;
          }
        </style>
      </head>
      <body>
        <h1>🎨 ArtSearch via local host</h1>
        <div class="search-box">
          <input type="text" id="query" placeholder="Type Here - Example: Monet " />
          <button onclick="search()">Search</button>
        </div>
        <div id="results"></div>

        <script>
          async function search() {
            const query = document.getElementById('query').value.trim();
            if (!query) return;

            const resultsDiv = document.getElementById('results');
            resultsDiv.innerHTML = '<div class="loading">Searching...</div>';

            try {
              const response = await fetch(\`/artsearch?query=\${encodeURIComponent(query)}&limit=5\`);
              
              if (response.status === 418) {
                const errorData = await response.json();
                throw new Error('Error: ' + (errorData.error || '418'));
              }

              if (!response.ok) {
                throw new Error(\`HTTP \${response.status}\`);
              }

              const data = await response.json();
              
              if (data.artworks && data.artworks.length > 0) {
              
                const artworks = data.artworks.slice(0, 5);
                
                let gridHtml = '<div class="results-header">🎨 Found (First5 results):</div>';
                gridHtml += '<div class="artworks-grid">';
                
                artworks.forEach(art => {
                  const imageUrl = art.image ? art.image.trim() : '';
                  const title = art.title || 'No title';
                  
                  gridHtml += \`
                    <div class="artwork-card">
                      \${imageUrl ? 
                        \`<img src="\${imageUrl}" alt="\${title}" class="artwork-image" onerror="this.style.display='none'">\` 
                        : ''
                      }
                      <div class="artwork-title">\${title}</div>
                    </div>
                  \`;
                });
                
                gridHtml += '</div>';
                resultsDiv.innerHTML = gridHtml;
              } else {
                resultsDiv.innerHTML = '<p class="error">Nothing found 😕</p>';
              }
            } catch (error) {
              console.error(error);
              resultsDiv.innerHTML = \`<p class="error">❌ Error: \${error.message || 'couldnt load'}</p>\`;
            }
          }

          
          document.getElementById('query').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') search();
          });
        </script>
      </body>
      </html>
    `;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  }


  @Get('artsearch')
  async proxyArtSearch(
    @Query() clientQuery: Record<string, string | string[]>,
    @Res() res: Response,
  ) {
    const apiKey = this.configService.get<string>('ARTSEARCH_API_KEY');

    if (!apiKey) {
      return res.status(418).json({
        error: 'ARTSEARCH_API_KEY is missing in environment variables',
      });
    }

    const params = {
      'api-key': apiKey,
      ...clientQuery,
    };

    try {
      const { data, status } = await firstValueFrom(
        this.httpService
          .get('https://api.artsearch.io/artworks', {
            params,
          })
          .pipe(
            catchError(() => {
              throw new Error('ArtSearch API error');
            }),
          ),
      );

      return res.status(status).json(data);
    } catch (error) {
      return res.status(418).json({
        error: 'Failed to fetch data from ArtSearch API',
      });
    }
  }
}