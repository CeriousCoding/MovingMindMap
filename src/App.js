import React, { useState, useCallback, useRef, useEffect } from 'react';
import ReactFlow, { 
  Background, 
  Controls, 
  applyNodeChanges, 
  applyEdgeChanges,
  addEdge,
  Handle,
  Position,
  MarkerType,
  NodeResizer 
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Hands } from '@mediapipe/hands';
import * as cam from '@mediapipe/camera_utils';

const StudyNode = ({ id, data, selected }) => {
  const getBorderRadius = () => {
    if (data.shape === 'pill') return '50px';
    if (data.shape === 'square') return '4px';
    return '20px'; 
  };

  const glassStyle = {
    width: '100%', height: '100%', padding: '16px', boxSizing: 'border-box',
    borderRadius: getBorderRadius(),
    background: data.color ? `${data.color}dd` : 'rgba(208, 191, 255, 0.85)',
    backdropFilter: 'blur(8px)',
    border: selected ? '2px solid #fff' : '1px solid rgba(255,255,255,0.2)',
    boxShadow: selected ? `0 0 20px ${data.color || '#d0bfff'}cc` : '0 8px 32px rgba(0,0,0,0.3)',
    display: 'flex', flexDirection: 'column', color: '#1a1a1a', position: 'relative',
    transition: 'border-radius 0.4s ease, box-shadow 0.3s ease'
  };

  const handleStyle = { width: '10px', height: '10px', background: '#fff', border: '2px solid #666' };

  return (
    <div style={glassStyle}>
      <NodeResizer color="#fff" isVisible={selected} minWidth={160} minHeight={100} />

      <Handle type="source" position={Position.Top} id="t" style={handleStyle} />
      <Handle type="source" position={Position.Bottom} id="b" style={handleStyle} />
      <Handle type="source" position={Position.Left} id="l" style={handleStyle} />
      <Handle type="source" position={Position.Right} id="r" style={handleStyle} />

      <input 
        value={data.label} 
        onChange={(evt) => data.onChange(id, evt.target.value)}
        placeholder="Topic..."
        style={{ border: 'none', background: 'transparent', textAlign: 'center', fontWeight: '800', width: '100%', outline: 'none' }} 
      />

      {data.showDetails && (
        <textarea 
          value={data.description} 
          onChange={(evt) => data.onDescChange(id, evt.target.value)}
          style={{ flexGrow: 1, marginTop: '10px', background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '8px', padding: '8px', resize: 'none' }}
        />
      )}

      <div style={{ display: 'flex', gap: '6px', marginTop: 'auto', justifyContent: 'center', alignItems: 'center' }}>
          <input type="color" value={data.color} onChange={(e) => data.onColorChange(id, e.target.value)} style={{ width: '18px', height: '18px', cursor: 'pointer', border: 'none', background: 'none' }} />
          <button onClick={() => data.onToggleDetails(id)} style={{ fontSize: '9px', padding: '4px 8px', borderRadius: '10px', border: 'none' }}>INFO</button>
          <button onClick={() => data.onShapeChange(id)} style={{ fontSize: '9px', padding: '4px 8px', borderRadius: '10px', border: 'none' }}>SHAPE</button>
          <button onClick={() => data.onAddChild(id)} style={{ background: '#fff', border: 'none', borderRadius: '10px', padding: '0 8px', fontWeight: 'bold' }}>+</button>
      </div>
    </div>
  );
};

const nodeTypes = { studyNode: StudyNode };

export default function App() {
  const [nodes, setNodes] = useState([{ 
    id: 'node-1', type: 'studyNode', 
    data: { label: 'Main Concept', description: '', color: '#7db4db', shape: 'rounded', showDetails: false }, 
    position: { x: 250, y: 150 }, style: { width: 220, height: 140 } 
  }]);
  const [edges, setEdges] = useState([]);
  const [handActive, setHandActive] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  
  const videoRef = useRef(null);
  const selectedNodeRef = useRef(null);

  // Keep ref in sync for the hand tracking loop
  useEffect(() => { selectedNodeRef.current = selectedNodeId; }, [selectedNodeId]);

  const onNodesChange = useCallback((chs) => setNodes((nds) => applyNodeChanges(chs, nds)), []);
  const onEdgesChange = useCallback((chs) => setEdges((eds) => applyEdgeChanges(chs, eds)), []);
  const onConnect = useCallback((params) => setEdges((eds) => addEdge({ ...params, animated: true, markerEnd: { type: MarkerType.ArrowClosed } }, eds)), []);

  // --- THE CANCEL LOGIC ---
  const onPaneClick = useCallback(() => setSelectedNodeId(null), []);

  const updateNode = (id, key, val) => setNodes(nds => nds.map(n => n.id === id ? { ...n, data: { ...n.data, [key]: val } } : n));

  const nodesWithData = nodes.map(node => ({
    ...node,
    selected: node.id === selectedNodeId,
    data: { 
      ...node.data, 
      onChange: (id, v) => updateNode(id, 'label', v),
      onDescChange: (id, v) => updateNode(id, 'description', v),
      onColorChange: (id, v) => updateNode(id, 'color', v),
      onToggleDetails: (id) => updateNode(id, 'showDetails', !node.data.showDetails),
      onShapeChange: (id) => updateNode(id, 'shape', node.data.shape === 'rounded' ? 'square' : node.data.shape === 'square' ? 'pill' : 'rounded'),
      onAddChild: () => setNodes(nds => [...nds, { id: `node-${Date.now()}`, type: 'studyNode', data: { label: 'New Topic', color: node.data.color, shape: node.data.shape }, position: { x: node.position.x + 300, y: node.position.y }, style: { width: 220, height: 140 } }])
    }
  }));

  useEffect(() => {
    if (!handActive) return;
    const hands = new Hands({ locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}` });
    hands.setOptions({ maxNumHands: 1, modelComplexity: 1, minDetectionConfidence: 0.8, minTrackingConfidence: 0.8 });
    
    hands.onResults((results) => {
      // Logic only runs if a node is SELECTED
      if (results.multiHandLandmarks?.length > 0 && selectedNodeRef.current) {
        const landmarks = results.multiHandLandmarks[0];
        const dist = Math.sqrt(Math.pow(landmarks[8].x - landmarks[4].x, 2) + Math.pow(landmarks[8].y - landmarks[4].y, 2));
        if (dist < 0.05) {
          const x = (1 - landmarks[8].x) * window.innerWidth;
          const y = landmarks[8].y * window.innerHeight;
          setNodes((nds) => nds.map((n) => n.id === selectedNodeRef.current ? { ...n, position: { x: x - 110, y: y - 70 } } : n));
        }
      }
    });

    const camera = new cam.Camera(videoRef.current, { onFrame: async () => { await hands.send({ image: videoRef.current }); }, width: 1280, height: 720 });
    camera.start();
    return () => camera.stop();
  }, [handActive]);

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#0a0c10' }}>
      <div style={{ position: 'absolute', top: 20, left: 20, zIndex: 1000, display: 'flex', gap: '10px' }}>
        <button onClick={() => setHandActive(!handActive)} style={{ padding: '10px 20px', borderRadius: '10px', background: handActive ? '#ff6b6b' : '#333', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>
          {handActive ? "HANDS: ON" : "START CAMERA"}
        </button>
        
        {selectedNodeId && (
          <button onClick={() => setSelectedNodeId(null)} style={{ padding: '10px 20px', borderRadius: '10px', background: 'rgba(255,255,255,0.1)', color: '#fff', border: '1px solid #555', cursor: 'pointer' }}>
            RELEASE NODE (ESC)
          </button>
        )}
      </div>

      <ReactFlow 
        nodes={nodesWithData} edges={edges} 
        onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} 
        onConnect={onConnect} 
        onNodeClick={(_, n) => setSelectedNodeId(n.id)}
        onPaneClick={onPaneClick} // <--- This handles the "Click background to cancel"
        nodeTypes={nodeTypes} connectionMode="loose" fitView
      >
        <Background color="#1a1c23" variant="dots" />
      </ReactFlow>
      <video ref={videoRef} style={{ display: 'none' }} />
    </div>
  );
}