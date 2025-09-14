import React, { useState } from 'react';
import { ExternalLink, FileText, ChevronDown, ChevronUp, Info } from 'lucide-react';
import type { Citation } from '../services/api';

interface CitationPanelProps {
  citations: Citation[];
}

interface CitationItemProps {
  citation: Citation;
  index: number;
}

const CitationItem: React.FC<CitationItemProps> = ({ citation, index }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const formatScore = (score?: number) => {
    if (!score) return 'N/A';
    return `${(score * 100).toFixed(1)}%`;
  };

  const handleToggle = () => {
    setIsExpanded(!isExpanded);
  };

  return (
    <div className="citation-item">
      <div className="citation-header" onClick={handleToggle}>
        <div className="citation-info">
          <div className="citation-number">#{index + 1}</div>
          <div className="citation-details">
            <h4 className="citation-title">
              {citation.title || `Source ${index + 1}`}
            </h4>
            {citation.source && (
              <p className="citation-source">{citation.source}</p>
            )}
          </div>
        </div>
        
        <div className="citation-actions">
          <div className="citation-score">
            <Info size={14} />
            <span>{formatScore(citation.score)}</span>
          </div>
          
          {citation.url && (
            <a
              href={citation.url}
              target="_blank"
              rel="noopener noreferrer"
              className="citation-link"
              onClick={(e) => e.stopPropagation()}
              title="Open source document"
            >
              <ExternalLink size={16} />
            </a>
          )}
          
          <button
            className="expand-button"
            title={isExpanded ? 'Collapse' : 'Expand'}
          >
            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {isExpanded && citation.chunk && (
        <div className="citation-content">
          <div className="citation-text">
            <p>{citation.chunk}</p>
          </div>
          
          {citation.source && (
            <div className="citation-metadata">
              <span className="metadata-label">Source:</span>
              <span className="metadata-value">{citation.source}</span>
            </div>
          )}
          
          <div className="citation-metadata">
            <span className="metadata-label">Relevance:</span>
            <span className="metadata-value">{formatScore(citation.score)}</span>
          </div>
        </div>
      )}
    </div>
  );
};

const CitationPanel: React.FC<CitationPanelProps> = ({ citations }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  if (citations.length === 0) {
    return null;
  }

  return (
    <div className={`citation-panel ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="panel-header">
        <div className="panel-title">
          <FileText size={18} />
          <h3>Sources ({citations.length})</h3>
        </div>
        
        <button
          className="collapse-button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          title={isCollapsed ? 'Expand sources' : 'Collapse sources'}
        >
          {isCollapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {!isCollapsed && (
        <div className="panel-content">
          <div className="citations-list">
            {citations.map((citation, index) => (
              <CitationItem
                key={citation.id}
                citation={citation}
                index={index}
              />
            ))}
          </div>
          
          <div className="panel-footer">
            <p className="footer-text">
              <Info size={14} />
              Responses are based only on information from these sources
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default CitationPanel;
