import React, {Component} from 'react';
import ReactDOM from 'react-dom';
import $ from 'jquery';
import {Canvas} from 'butterfly-dag';
import mockData from './data.js';

import 'butterfly-dag/dist/index.css';
import './index.less';

const COLLAPSED_HEADER_HEIGHT = 32;

class LiteGraph extends Component {
  constructor() {
    super();
  }
  componentDidMount() {
    let root = document.getElementById('dag-canvas');
    this.canvas = new Canvas({
      root: root,
      disLinkable: true, // 可删除连线
      linkable: true,    // 可连线
      draggable: true,   // 可拖动
      zoomable: true,    // 可放大
      moveable: true,    // 可平移
      theme: {
        edge: {
          shapeType: 'AdvancedBezier'
        }
      }
    });
    this.canvas.on('InnerEvents', (data) => {
      if (data.type === 'group:collapse') {
        const group = data.group;
        if (!group || !group.nodes || !group.nodes.length) return;
        const nodeIds = new Set(group.nodes.map((n) => n.id));
        const edgesToHide = this.canvas.edges.filter(
          (e) => nodeIds.has(e.sourceNode.id) && nodeIds.has(e.targetNode.id)
        );
        group._hiddenEdges = edgesToHide;
        edgesToHide.forEach((e) => $(e.dom).css('visibility', 'hidden'));

        const gLeft = group.left != null ? group.left : $(group.dom).position().left;
        const gTop = group.top != null ? group.top : $(group.dom).position().top;
        const gWidth = group.getWidth ? group.getWidth() : $(group.dom).width();
        const anchorCenterX = gLeft + gWidth / 2;
        const anchorCenterY = gTop + COLLAPSED_HEADER_HEIGHT;

        const edgesToRedirect = this.canvas.edges.filter((e) => {
          const srcIn = nodeIds.has(e.sourceNode.id);
          const tgtIn = nodeIds.has(e.targetNode.id);
          return (srcIn && !tgtIn) || (!srcIn && tgtIn);
        });
        edgesToRedirect.forEach((edge) => {
          const setAnchor = (ep) => {
            const w = ep._width != null ? ep._width : 0;
            const h = ep._height != null ? ep._height : 0;
            ep._left = ep._posLeft = anchorCenterX - w / 2;
            ep._top = ep._posTop = anchorCenterY - h / 2;
          };
          if (nodeIds.has(edge.sourceNode.id)) setAnchor(edge.sourceEndpoint);
          if (nodeIds.has(edge.targetNode.id)) setAnchor(edge.targetEndpoint);
          edge.redraw();
        });
      } else if (data.type === 'group:expand') {
        const group = data.group;
        if (!group || !group.nodes || !group.nodes.length) return;
        if (group._hiddenEdges) {
          group._hiddenEdges.forEach((e) => $(e.dom).css('visibility', 'visible'));
          group._hiddenEdges = null;
        }
        group.nodes.forEach((node) => {
          (node.endpoints || []).forEach((ep) => {
            if (ep.updatePos) ep.updatePos();
          });
        });
      }
    });
    this.canvas.draw(mockData, () => {
      this.canvas.setGridMode(true, {
        isAdsorb: false,         // 是否自动吸附,默认关闭
        theme: {
          shapeType: 'circle',     // 展示的类型，支持line & circle
          gap: 20,               // 网格间隙
          background: 'rgba(0, 0, 0, 0.65)',     // 网格背景颜色
          circleRadiu: 1.5,        // 圆点半径
          circleColor: 'rgba(255, 255, 255, 0.8)'    // 圆点颜色
        }
      });
    });
  }
  render() {
    return (
      <div className='litegraph-page'>
        <div className='litegraph-canvas' id='dag-canvas'></div>
      </div>
    );
  }
}

ReactDOM.render(<LiteGraph />, document.getElementById('root'));
