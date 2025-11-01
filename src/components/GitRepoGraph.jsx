import React, { useEffect, useState, useRef } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import { Search, Github, Star, GitFork, Code, X, Sparkles, Activity } from 'lucide-react';

export default function GitRepoGraph() {
  const [data, setData] = useState({ nodes: [], links: [] });
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const fgRef = useRef();

  const languageColors = {
    JavaScript: '#f1e05a',
    TypeScript: '#3178c6',
    Python: '#3572A5',
    Java: '#b07219',
    'C++': '#f34b7d',
    C: '#555555',
    'C#': '#178600',
    Go: '#00ADD8',
    Rust: '#dea584',
    Ruby: '#701516',
    PHP: '#4F5D95',
    Swift: '#F05138',
    Kotlin: '#A97BFF',
    HTML: '#e34c26',
    CSS: '#563d7c',
    Vue: '#41b883',
    Shell: '#89e051',
    Dart: '#00B4AB',
    Scala: '#c22d40',
    Elixir: '#6e4a7e',
    Haskell: '#5e5086',
    Lua: '#000080',
    Perl: '#0298c3',
    R: '#198ce7',
    Unknown: '#8b8b8b'
  };

  const fetchRepos = async (user) => {
    setLoading(true);
    setError('');
    setSelectedNode(null);
    
    try {
      let allRepos = [];
      let page = 1;
      let hasMore = true;

      while (hasMore && page <= 10) {
        const repoRes = await fetch(
          `https://api.github.com/users/${user}/repos?per_page=100&page=${page}&sort=updated`
        );
        
        if (!repoRes.ok) {
          throw new Error(repoRes.status === 404 ? 'User not found' : 'Failed to fetch repos');
        }
        
        const repos = await repoRes.json();
        if (repos.length === 0) hasMore = false;
        allRepos = [...allRepos, ...repos];
        page++;
      }

      if (allRepos.length === 0) {
        throw new Error('No repositories found');
      }

      const reposWithTopics = await Promise.all(
        allRepos.map(async (repo) => {
          try {
            const topicRes = await fetch(
              `https://api.github.com/repos/${user}/${repo.name}/topics`,
              { headers: { Accept: 'application/vnd.github.mercy-preview+json' } }
            );
            const topicData = await topicRes.json();
            return { ...repo, topics: topicData.names || [] };
          } catch {
            return { ...repo, topics: [] };
          }
        })
      );

      const totalStars = reposWithTopics.reduce((sum, r) => sum + r.stargazers_count, 0);
      const totalForks = reposWithTopics.reduce((sum, r) => sum + r.forks_count, 0);
      const languages = [...new Set(reposWithTopics.map(r => r.language).filter(Boolean))];
      
      setStats({
        totalRepos: reposWithTopics.length,
        totalStars,
        totalForks,
        languages: languages.length
      });

      const nodes = reposWithTopics.map((repo) => {
        const starSize = Math.log(repo.stargazers_count + 1) * 2.5;
        const forkSize = Math.log(repo.forks_count + 1) * 1.8;
        const baseSize = 4;
        
        return {
          id: repo.name,
          name: repo.name,
          language: repo.language || 'Unknown',
          size: Math.max(baseSize + starSize + forkSize, 5),
          stars: repo.stargazers_count,
          forks: repo.forks_count,
          description: repo.description,
          url: repo.html_url,
          topics: repo.topics,
          color: languageColors[repo.language] || languageColors.Unknown,
          updatedAt: repo.updated_at
        };
      });

      const links = [];
      const linkMap = new Map();

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const sharedTopics = nodes[i].topics.filter((t) =>
            nodes[j].topics.includes(t)
          );
          
          const sameLanguage = nodes[i].language === nodes[j].language && 
                               nodes[i].language !== 'Unknown';
          
          if (sharedTopics.length > 0 || sameLanguage) {
            const linkKey = `${nodes[i].id}-${nodes[j].id}`;
            if (!linkMap.has(linkKey)) {
              const strength = sharedTopics.length + (sameLanguage ? 2 : 0);
              links.push({
                source: nodes[i].id,
                target: nodes[j].id,
                value: strength,
                sharedTopics
              });
              linkMap.set(linkKey, true);
            }
          }
        }
      }

      setData({ nodes, links });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    if (inputValue.trim()) {
      fetchRepos(inputValue.trim());
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  useEffect(() => {
    if (fgRef.current && data.nodes.length > 0) {
      fgRef.current.cameraPosition({ z: 1000 });
      fgRef.current.d3Force('charge').strength(-150);
      fgRef.current.d3Force('link').distance(link => 120 / Math.sqrt(link.value + 1));
      fgRef.current.d3Force('center').strength(0.05);
    }
  }, [data]);

  const handleNodeClick = (node) => {
    setSelectedNode(node);
    const distance = 250;
    const distRatio = 1 + distance / Math.hypot(node.x, node.y, node.z);
    fgRef.current.cameraPosition(
      { x: node.x * distRatio, y: node.y * distRatio, z: node.z * distRatio },
      node,
      1500
    );
  };

  const handleBackgroundClick = () => {
    setSelectedNode(null);
  };

  const StatCard = ({ icon: Icon, label, value, iconColor, iconBg, gradient }) => (
    <div style={{
      background: gradient,
      borderRadius: '16px',
      padding: '20px 24px',
      border: '1px solid rgba(255, 255, 255, 0.08)',
      backdropFilter: 'blur(20px)',
      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
      cursor: 'default',
      minWidth: '160px'
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.transform = 'translateY(-4px)';
      e.currentTarget.style.boxShadow = '0 12px 40px rgba(0, 0, 0, 0.4)';
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.transform = 'translateY(0)';
      e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.3)';
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
        <div style={{
          width: '40px',
          height: '40px',
          borderRadius: '12px',
          background: iconBg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: `0 4px 16px ${iconColor}40`
        }}>
          <Icon style={{ width: '20px', height: '20px', color: 'white' }} />
        </div>
        <div>
          <div style={{ fontSize: '12px', color: 'rgba(255, 255, 255, 0.6)', fontWeight: '500', marginBottom: '4px' }}>
            {label}
          </div>
          <div style={{ fontSize: '24px', fontWeight: '700', color: 'white', lineHeight: '1' }}>
            {value}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div style={{
      position: 'relative',
      width: '100vw',
      height: '100vh',
      background: 'linear-gradient(to bottom right, #0a0a12 0%, #0f0f1e 50%, #0a0a12 100%)',
      overflow: 'hidden',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Inter", sans-serif'
    }}>
      <div style={{
        position: 'absolute',
        top: '-50%',
        left: '-50%',
        width: '200%',
        height: '200%',
        background: 'radial-gradient(circle at 50% 50%, rgba(59, 130, 246, 0.08) 0%, transparent 50%)',
        animation: 'pulse 8s ease-in-out infinite',
        pointerEvents: 'none'
      }} />

      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 20,
        background: 'linear-gradient(to bottom, rgba(10, 10, 18, 0.98), rgba(10, 10, 18, 0.95) 70%, transparent)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
        padding: '24px 40px'
      }}>
        <div style={{ maxWidth: '1600px', margin: '0 auto' }}>
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            marginBottom: '32px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div style={{
                width: '48px',
                height: '48px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 24px rgba(59, 130, 246, 0.3)'
              }}>
                <Github style={{ width: '28px', height: '28px', color: 'white' }} />
              </div>
              <div>
                <h1 style={{ 
                  fontSize: '28px', 
                  fontWeight: '800', 
                  background: 'linear-gradient(135deg, #ffffff 0%, #a5b4fc 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  margin: 0,
                  letterSpacing: '-0.02em'
                }}>
                  Repository Universe
                </h1>
                <p style={{
                  margin: '4px 0 0 0',
                  fontSize: '13px',
                  color: 'rgba(255, 255, 255, 0.5)',
                  fontWeight: '500'
                }}>
                  Visualize your GitHub ecosystem in 3D
                </p>
              </div>
            </div>
          </div>

          {stats && (
            <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', flexWrap: 'wrap' }}>
              <StatCard 
                icon={Code}
                label="Repositories"
                value={stats.totalRepos}
                iconColor="#6366f1"
                iconBg="linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)"
                gradient="linear-gradient(135deg, rgba(99, 102, 241, 0.12) 0%, rgba(139, 92, 246, 0.12) 100%)"
              />
              <StatCard 
                icon={Star}
                label="Total Stars"
                value={stats.totalStars.toLocaleString()}
                iconColor="#f59e0b"
                iconBg="linear-gradient(135deg, #f59e0b 0%, #f97316 100%)"
                gradient="linear-gradient(135deg, rgba(245, 158, 11, 0.12) 0%, rgba(249, 115, 22, 0.12) 100%)"
              />
              <StatCard 
                icon={GitFork}
                label="Total Forks"
                value={stats.totalForks.toLocaleString()}
                iconColor="#10b981"
                iconBg="linear-gradient(135deg, #10b981 0%, #06b6d4 100%)"
                gradient="linear-gradient(135deg, rgba(16, 185, 129, 0.12) 0%, rgba(6, 182, 212, 0.12) 100%)"
              />
              <StatCard 
                icon={Activity}
                label="Languages"
                value={stats.languages}
                iconColor="#ec4899"
                iconBg="linear-gradient(135deg, #ec4899 0%, #f43f5e 100%)"
                gradient="linear-gradient(135deg, rgba(236, 72, 153, 0.12) 0%, rgba(244, 63, 94, 0.12) 100%)"
              />
            </div>
          )}
          
          <div style={{ display: 'flex', gap: '12px', maxWidth: '700px' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <div style={{
                position: 'absolute',
                left: '16px',
                top: '50%',
                transform: 'translateY(-50%)',
                width: '20px',
                height: '20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Search style={{ width: '20px', height: '20px', color: 'rgba(255, 255, 255, 1)' }} />
              </div>
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Enter GitHub username to explore..."
                style={{
                  width: '100%',
                  paddingLeft: '48px',
                  paddingRight: '20px',
                  paddingTop: '16px',
                  paddingBottom: '16px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '12px',
                  color: 'white',
                  fontSize: '15px',
                  fontWeight: '500',
                  outline: 'none',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  backdropFilter: 'blur(10px)',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = 'rgba(59, 130, 246, 0.5)';
                  e.target.style.background = 'rgba(255, 255, 255, 0.08)';
                  e.target.style.boxShadow = '0 8px 24px rgba(59, 130, 246, 0.15), 0 0 0 3px rgba(59, 130, 246, 0.1)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                  e.target.style.background = 'rgba(255, 255, 255, 0.05)';
                  e.target.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.1)';
                }}
              />
            </div>
            <button
              onClick={handleSearch}
              disabled={loading}
              style={{
                padding: '16px 32px',
                background: loading ? 'rgba(75, 85, 99, 0.6)' : 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)',
                color: 'white',
                fontWeight: '600',
                borderRadius: '12px',
                border: 'none',
                cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                fontSize: '15px',
                boxShadow: loading ? 'none' : '0 8px 24px rgba(59, 130, 246, 0.3)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
              onMouseEnter={(e) => {
                if (!loading) {
                  e.target.style.transform = 'translateY(-2px)';
                  e.target.style.boxShadow = '0 12px 32px rgba(59, 130, 246, 0.4)';
                }
              }}
              onMouseLeave={(e) => {
                if (!loading) {
                  e.target.style.transform = 'translateY(0)';
                  e.target.style.boxShadow = '0 8px 24px rgba(59, 130, 246, 0.3)';
                }
              }}
            >
              {loading ? (
                <>
                  <div style={{
                    width: '16px',
                    height: '16px',
                    border: '2px solid rgba(255, 255, 255, 0.3)',
                    borderTopColor: 'white',
                    borderRadius: '50%',
                    animation: 'spin 0.8s linear infinite'
                  }} />
                  Loading...
                </>
              ) : (
                <>
                  <Sparkles style={{ width: '18px', height: '18px' }} />
                  Visualize
                </>
              )}
            </button>
          </div>
          
          {error && (
            <div style={{
              marginTop: '16px',
              padding: '16px 20px',
              background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.15) 0%, rgba(220, 38, 38, 0.15) 100%)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '12px',
              color: '#fca5a5',
              fontSize: '14px',
              fontWeight: '500',
              backdropFilter: 'blur(10px)',
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}>
              <div style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: '#ef4444'
              }} />
              {error}
            </div>
          )}
        </div>
      </div>

      {selectedNode && (
        <div style={{
          position: 'absolute',
          top: stats ? '380px' : '220px',
          right: '32px',
          zIndex: 20,
          width: '360px',
          background: 'linear-gradient(135deg, rgba(17, 24, 39, 0.95) 0%, rgba(31, 41, 55, 0.95) 100%)',
          backdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '20px',
          padding: '28px',
          color: 'white',
          boxShadow: '0 24px 48px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05)',
          animation: 'slideIn 0.4s cubic-bezier(0.4, 0, 0.2, 1)'
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '16px' }}>
            <h3 style={{
              fontSize: '20px',
              fontWeight: '700',
              background: 'linear-gradient(135deg, #60a5fa 0%, #a78bfa 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              margin: 0,
              wordBreak: 'break-word',
              paddingRight: '12px',
              lineHeight: '1.3'
            }}>
              {selectedNode.name}
            </h3>
            <button
              onClick={() => setSelectedNode(null)}
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '8px',
                color: 'rgba(255, 255, 255, 0.6)',
                cursor: 'pointer',
                padding: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                e.target.style.background = 'rgba(255, 255, 255, 0.1)';
                e.target.style.color = 'white';
              }}
              onMouseLeave={(e) => {
                e.target.style.background = 'rgba(255, 255, 255, 0.05)';
                e.target.style.color = 'rgba(255, 255, 255, 0.6)';
              }}
            >
              <X style={{ width: '18px', height: '18px' }} />
            </button>
          </div>
          
          {selectedNode.description && (
            <p style={{
              fontSize: '14px',
              color: 'rgba(255, 255, 255, 0.7)',
              marginBottom: '20px',
              lineHeight: '1.6',
              fontWeight: '400'
            }}>
              {selectedNode.description}
            </p>
          )}
          
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '12px',
            marginBottom: '20px'
          }}>
            <div style={{
              padding: '14px',
              background: 'rgba(255, 255, 255, 0.04)',
              borderRadius: '12px',
              border: '1px solid rgba(255, 255, 255, 0.06)'
            }}>
              <div style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.5)', fontWeight: '600', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Language
              </div>
              <div style={{ fontSize: '14px', fontWeight: '600', color: selectedNode.color, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: selectedNode.color,
                  boxShadow: `0 0 8px ${selectedNode.color}`
                }} />
                {selectedNode.language}
              </div>
            </div>
            <div style={{
              padding: '14px',
              background: 'rgba(255, 255, 255, 0.04)',
              borderRadius: '12px',
              border: '1px solid rgba(255, 255, 255, 0.06)'
            }}>
              <div style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.5)', fontWeight: '600', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Stars
              </div>
              <div style={{ fontSize: '18px', fontWeight: '700', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Star style={{ width: '14px', height: '14px', fill: '#fbbf24' }} />
                {selectedNode.stars}
              </div>
            </div>
            <div style={{
              padding: '14px',
              background: 'rgba(255, 255, 255, 0.04)',
              borderRadius: '12px',
              border: '1px solid rgba(255, 255, 255, 0.06)'
            }}>
              <div style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.5)', fontWeight: '600', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Forks
              </div>
              <div style={{ fontSize: '18px', fontWeight: '700', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <GitFork style={{ width: '14px', height: '14px' }} />
                {selectedNode.forks}
              </div>
            </div>
            <div style={{
              padding: '14px',
              background: 'rgba(255, 255, 255, 0.04)',
              borderRadius: '12px',
              border: '1px solid rgba(255, 255, 255, 0.06)'
            }}>
              <div style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.5)', fontWeight: '600', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Topics
              </div>
              <div style={{ fontSize: '18px', fontWeight: '700', color: '#a78bfa' }}>
                {selectedNode.topics.length}
              </div>
            </div>
          </div>

          {selectedNode.topics.length > 0 && (
            <div style={{ marginBottom: '20px' }}>
              <div style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.5)', fontWeight: '600', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Repository Topics
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {selectedNode.topics.slice(0, 6).map((topic) => (
                  <span
                    key={topic}
                    style={{
                      padding: '6px 12px',
                      background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(139, 92, 246, 0.15) 100%)',
                      border: '1px solid rgba(96, 165, 250, 0.3)',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#93c5fd',
                      fontWeight: '500'
                    }}
                  >
                    {topic}
                  </span>
                ))}
              </div>
            </div>
          )}

          <a
            href={selectedNode.url}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              width: '100%',
              padding: '14px',
              background: 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)',
              color: 'white',
              textAlign: 'center',
              borderRadius: '12px',
              fontWeight: '600',
              textDecoration: 'none',
              fontSize: '14px',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              boxShadow: '0 8px 20px rgba(59, 130, 246, 0.3)'
            }}
            onMouseEnter={(e) => {
              e.target.style.transform = 'translateY(-2px)';
              e.target.style.boxShadow = '0 12px 28px rgba(59, 130, 246, 0.4)';
            }}
            onMouseLeave={(e) => {
              e.target.style.transform = 'translateY(0)';
              e.target.style.boxShadow = '0 8px 20px rgba(59, 130, 246, 0.3)';
            }}
          >
            <Github style={{ width: '18px', height: '18px' }} />
            View on GitHub
          </a>
        </div>
      )}

      {data.nodes.length > 0 && (
        <div style={{
          position: 'absolute',
          bottom: '32px',
          left: '32px',
          zIndex: 20,
          background: 'linear-gradient(135deg, rgba(17, 24, 39, 0.95) 0%, rgba(31, 41, 55, 0.95) 100%)',
          backdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '20px',
          padding: '24px',
          color: 'white',
          maxWidth: '360px',
          boxShadow: '0 24px 48px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #f59e0b 0%, #f97316 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)'
            }}>
              <Code style={{ width: '18px', height: '18px', color: 'white' }} />
            </div>
            <h4 style={{ 
              fontSize: '16px', 
              fontWeight: '700', 
              color: 'white',
              margin: 0
            }}>
              Language Distribution
            </h4>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '20px' }}>
            {Object.entries(
              data.nodes.reduce((acc, node) => {
                acc[node.language] = (acc[node.language] || 0) + 1;
                return acc;
              }, {})
            )
              .sort((a, b) => b[1] - a[1])
              .slice(0, 8)
              .map(([lang, count]) => (
                <div 
                  key={lang} 
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '10px',
                    padding: '8px 12px',
                    background: 'rgba(255, 255, 255, 0.04)',
                    borderRadius: '10px',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
                    e.currentTarget.style.transform = 'scale(1.02)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)';
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                >
                  <div
                    style={{
                      width: '14px',
                      height: '14px',
                      borderRadius: '50%',
                      background: languageColors[lang] || languageColors.Unknown,
                      flexShrink: 0,
                      boxShadow: `0 0 8px ${(languageColors[lang] || languageColors.Unknown)}80`
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ 
                      fontSize: '12px',
                      fontWeight: '600',
                      color: 'white',
                      overflow: 'hidden', 
                      textOverflow: 'ellipsis', 
                      whiteSpace: 'nowrap' 
                    }}>
                      {lang}
                    </div>
                    <div style={{
                      fontSize: '11px',
                      color: 'rgba(255, 255, 255, 0.5)',
                      fontWeight: '500'
                    }}>
                      {count} {count === 1 ? 'repo' : 'repos'}
                    </div>
                  </div>
                </div>
              ))}
          </div>
          <div style={{
            paddingTop: '16px',
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
            fontSize: '12px',
            color: 'rgba(255, 255, 255, 0.6)',
            lineHeight: '1.6'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#60a5fa' }} />
              <span>Click nodes to view repository details</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#a78bfa' }} />
              <span>Links connect repos with shared topics/languages</span>
            </div>
          </div>
        </div>
      )}

      <div style={{ width: '100%', height: '100%' }}>
        {data.nodes.length > 0 ? (
          <ForceGraph3D
            ref={fgRef}
            graphData={data}
            backgroundColor="#0a0a12"
            nodeLabel={(node) => `
              <div style="
                background: linear-gradient(135deg, rgba(17, 24, 39, 0.98) 0%, rgba(31, 41, 55, 0.98) 100%);
                padding: 14px 18px;
                border-radius: 12px;
                border: 1px solid rgba(255, 255, 255, 0.15);
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                box-shadow: 0 12px 32px rgba(0, 0, 0, 0.6);
                backdrop-filter: blur(10px);
                min-width: 200px;
              ">
                <div style="
                  color: ${node.color};
                  font-weight: 700;
                  margin-bottom: 8px;
                  font-size: 14px;
                  letter-spacing: -0.01em;
                ">${node.name}</div>
                <div style="
                  display: flex;
                  align-items: center;
                  gap: 6px;
                  margin-bottom: 6px;
                ">
                  <div style="
                    width: 8px;
                    height: 8px;
                    border-radius: 50%;
                    background: ${node.color};
                    box-shadow: 0 0 6px ${node.color};
                  "></div>
                  <span style="color: rgba(255, 255, 255, 0.7); font-size: 12px; font-weight: 500;">${node.language}</span>
                </div>
                <div style="
                  display: flex;
                  gap: 16px;
                  margin-top: 10px;
                  padding-top: 10px;
                  border-top: 1px solid rgba(255, 255, 255, 0.1);
                ">
                  <div style="display: flex; align-items: center; gap: 4px;">
                    <span style="color: #fbbf24; font-size: 11px;">⭐</span>
                    <span style="color: rgba(255, 255, 255, 0.8); font-size: 12px; font-weight: 600;">${node.stars}</span>
                  </div>
                  <div style="display: flex; align-items: center; gap: 4px;">
                    <span style="color: #94a3b8; font-size: 11px;">🔱</span>
                    <span style="color: rgba(255, 255, 255, 0.8); font-size: 12px; font-weight: 600;">${node.forks}</span>
                  </div>
                </div>
              </div>
            `}
            nodeColor={(node) => node.color}
            nodeVal={(node) => node.size}
            nodeOpacity={0.9}
            nodeResolution={16}
            linkColor="#6496ff"
            linkOpacity={0.12}
            linkWidth={(link) => Math.sqrt(link.value) * 0.6}
            linkDirectionalParticles={(link) => Math.min(link.value, 4)}
            linkDirectionalParticleWidth={2}
            linkDirectionalParticleSpeed={0.005}
            linkDirectionalParticleColor="#78b4ff"
            onNodeClick={handleNodeClick}
            onBackgroundClick={handleBackgroundClick}
            enableNodeDrag={true}
            enableNavigationControls={true}
            showNavInfo={false}
            cooldownTime={3000}
          />
        ) : !loading && !error && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            animation: 'fadeIn 0.6s ease-out'
          }}>
            <div style={{ textAlign: 'center', maxWidth: '500px' }}>
              <div style={{
                width: '120px',
                height: '120px',
                margin: '0 auto 32px',
                borderRadius: '30px',
                background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(139, 92, 246, 0.15) 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '2px solid rgba(59, 130, 246, 0.2)',
                boxShadow: '0 20px 40px rgba(59, 130, 246, 0.1)'
              }}>
                <Github style={{ width: '64px', height: '64px', color: 'rgba(96, 165, 250, 0.4)' }} />
              </div>
              <h2 style={{ 
                fontSize: '32px', 
                fontWeight: '800', 
                background: 'linear-gradient(135deg, #ffffff 0%, #a5b4fc 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                marginBottom: '16px',
                letterSpacing: '-0.02em'
              }}>
                Explore the GitHub Universe
              </h2>
              <p style={{ 
                color: 'rgba(255, 255, 255, 0.5)', 
                fontSize: '16px',
                lineHeight: '1.6',
                fontWeight: '500'
              }}>
                Enter any GitHub username above to visualize their repository network in stunning 3D. Watch as connections between projects come to life.
              </p>
            </div>
          </div>
        )}
      </div>

      <style>
        {`
          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
          }
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          @keyframes slideIn {
            from {
              opacity: 0;
              transform: translateX(20px);
            }
            to {
              opacity: 1;
              transform: translateX(0);
            }
          }
          @keyframes slideDown {
            from {
              opacity: 0;
              transform: translateX(-50%) translateY(-20px);
            }
            to {
              opacity: 1;
              transform: translateX(-50%) translateY(0);
            }
          }
          @keyframes fadeIn {
            from {
              opacity: 0;
              transform: scale(0.95);
            }
            to {
              opacity: 1;
              transform: scale(1);
            }
          }
        `}
      </style>
    </div>
  );
}