package middleware

import (
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

type visitorBucket struct {
	count       int
	windowStart time.Time
}

// RateLimiter applies a lightweight per-IP fixed-window request limit.
func RateLimiter(maxRequests int, window time.Duration) gin.HandlerFunc {
	var mu sync.Mutex
	visitors := make(map[string]*visitorBucket)

	return func(c *gin.Context) {
		ip := c.ClientIP()
		now := time.Now()

		mu.Lock()
		bucket, exists := visitors[ip]
		if !exists || now.Sub(bucket.windowStart) > window {
			visitors[ip] = &visitorBucket{count: 1, windowStart: now}
			// Keep map bounded in long-running processes
			if len(visitors) > 4096 {
				for k, v := range visitors {
					if now.Sub(v.windowStart) > window {
						delete(visitors, k)
					}
				}
			}
			mu.Unlock()
			c.Next()
			return
		}

		if bucket.count >= maxRequests {
			mu.Unlock()
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"error": "Rate limit exceeded. Please retry shortly.",
			})
			return
		}

		bucket.count++
		mu.Unlock()
		c.Next()
	}
}
