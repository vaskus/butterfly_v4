import {Group} from 'butterfly-dag';
import $ from 'jquery';
import _ from 'lodash';

const HEADER_HEIGHT = 32;
const COLLAPSED_HEIGHT = HEADER_HEIGHT;

class BaseGroup extends Group {
  constructor(opts) {
    super(opts);
    this.id = opts.id;
    this.left = opts.left;
    this.top = opts.top;
    this.width = opts.width;
    this.height = opts.height;
    this.options = opts.options;
    this.nodes = [];
    this.groups = [];
    this._collapsed = false;
    this._contentWrapper = null;
    this._expandBtn = null;
    this._savedWidth = null;
    this._savedHeight = null;
    this._isInited = false;
    this.draggable = opts.draggable !== false;
    this.endpoints = opts.endpoints || [];
  }

  _init(obj = {}) {
    if (this._isInited) {
      return;
    }
    if (obj.left != null) this.left = obj.left;
    if (obj.top != null) this.top = obj.top;
    if (obj.width != null) this.width = obj.width;
    if (obj.height != null) this.height = obj.height;
    this._isInited = true;
    if (obj.group != null) this.group = obj.group;
    if (obj.dom) {
      this.dom = obj.dom;
    } else {
      this.dom = this.draw({
        id: this.id,
        top: this.top,
        left: this.left,
        width: this.width,
        height: this.height,
        options: this.options
      });
    }
    if (this.dom && !this._dragListenerAttached) {
      this._attachDragListener(this.dom);
      this._dragListenerAttached = true;
    }
  }

  draw(obj) {
    let _dom = obj.dom;
    if (!_dom) {
      _dom = $('<div></div>')
        .attr('class', 'test_group')
        .css('top', obj.top)
        .css('left', obj.left)
        .attr('id', obj.id);
    }
    const group = $(_dom);

    // Header: title + collapse/expand button
    const header = $('<div class="test_group-header"></div>')
      .css('height', HEADER_HEIGHT + 'px');
    const titleSpan = $('<span class="text"></span>');
    if (_.get(obj, 'options.text')) {
      titleSpan.text(obj.options.text);
    }
    header.append(titleSpan);

    const expandBtn = $('<button type="button" class="test_group-toggle" aria-label="Collapse group" title="Collapse"></button>')
      .text('−');
    header.append(expandBtn);
    group.append(header);
    this._expandBtn = expandBtn;

    // Content wrapper: container + nodes (nodes added via _appendChildren)
    this._contentWrapper = $('<div class="test_group-content"></div>');
    this._container = $('<div class="test_container"></div>');
    this._contentWrapper.append(this._container);
    group.append(this._contentWrapper);

    expandBtn.on('click', (e) => {
      e.stopPropagation();
      this.toggleCollapse();
    });

    if (obj.top !== undefined) {
      this.top = obj.top;
      group.css('top', obj.top + 'px');
    }
    if (obj.left !== undefined) {
      this.left = obj.left;
      group.css('left', obj.left + 'px');
    }
    if (obj.width !== undefined) {
      this.width = obj.width;
      group.css('width', obj.width + 'px');
    }
    if (obj.height !== undefined) {
      this.height = obj.height;
      group.css('height', obj.height + 'px');
    }

    this.setResize(true, group[0]);

    if (!this._dragListenerAttached) {
      this._attachDragListener(group[0]);
      this._dragListenerAttached = true;
    }

    return group[0];
  }

  _attachDragListener(dom) {
    $(dom).on('mousedown', (e) => {
      const target = e.target;
      if (this._contentWrapper && this._contentWrapper[0] && this._contentWrapper[0].contains(target)) {
        return;
      }
      const isOnNode = this.nodes.some(
        (node) => node.dom && (node.dom === target || node.dom.contains(target))
      );
      if (isOnNode) {
        return;
      }
      const classAttr = $(target).attr('class') || '';
      if (classAttr.indexOf('butterfly-group-icon-resize') !== -1 || classAttr.indexOf('test_group-resize') !== -1) {
        return;
      }
      if ($(target).closest('.test_group-toggle').length) {
        return;
      }
      if (e.button !== 0) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (this.draggable) {
        this.emit('InnerEvents', {
          type: 'group:dragBegin',
          data: this
        });
      }
    });
  }

  _moveTo(x, y) {
    $(this.dom).css('top', y + 'px').css('left', x + 'px');
    (this.endpoints || []).forEach((item) => {
      if (item.moveTo) {
        item.moveTo(x - this.left + item._left, y - this.top + item._top);
      }
    });
    const allItems = (grp) => {
      const result = [];
      const queue = [grp];
      while (queue.length > 0) {
        const item = queue.pop();
        result.push(...(item.nodes || []), ...(item.groups || []));
        queue.push(...(item.groups || []));
      }
      return result;
    };
    allItems(this).forEach((item) => {
      (item.endpoints || []).forEach((point) => {
        if (point.updatePos) point.updatePos();
      });
    });
    this.top = y;
    this.left = x;
  }

  setResize(flat, container = this.dom, resizeDom) {
    if (!flat || !container) {
      return;
    }
    const onResizeMouseDown = (e) => {
      if (e.button !== 0) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      this.emit('InnerEvents', {
        type: 'group:resize',
        group: this
      });
    };
    const icon = resizeDom
      ? $(resizeDom).addClass('butterfly-group-icon-resize test_group-resize')
      : $('<span class="butterfly-group-icon-resize test_group-resize" role="button" aria-label="Resize group" title="Resize"></span>');
    $(container).append(icon);
    icon.on('mousedown', onResizeMouseDown);
  }

  setSize(width = this.width, height = this.height) {
    this.width = width;
    this.height = height;
    $(this.dom).css('width', width + 'px').css('height', height + 'px');
    if (this._collapsed) {
      this._savedWidth = width;
    } else {
      this._savedWidth = width;
      this._savedHeight = height;
    }
  }

  _appendChildren(children = []) {
    if (!this._contentWrapper || this._contentWrapper.length === 0) {
      return;
    }
    children.forEach((item) => {
      item._group = this;
      item.group = this.id;
      this._contentWrapper.append(item.dom);
      if (item.__type === 'node') {
        this.nodes.push(item);
      } else {
        this.groups.push(item);
      }
    });
  }

  toggleCollapse() {
    if (this._collapsed) {
      this.stretch();
    } else {
      this.collapse();
    }
  }

  collapse() {
    if (this._collapsed) {
      return;
    }
    this._collapsed = true;
    this._savedWidth = this.width != null ? this.width : $(this.dom).width();
    this._savedHeight = this.height != null ? this.height : $(this.dom).height();
    this.width = this._savedWidth;
    this.height = COLLAPSED_HEIGHT;
    $(this.dom).addClass('test_group--collapsed');
    $(this.dom).css({ width: this._savedWidth + 'px', height: COLLAPSED_HEIGHT + 'px' });
    this._contentWrapper.hide();
    this._expandBtn.text('+').attr('aria-label', 'Expand group').attr('title', 'Expand');
    this.emit('InnerEvents', { type: 'group:collapse', group: this });
  }

  stretch() {
    if (!this._collapsed) {
      return;
    }
    this._collapsed = false;
    const w = this._savedWidth != null ? this._savedWidth : this.width;
    const h = this._savedHeight != null ? this._savedHeight : 240;
    this.width = w;
    this.height = h;
    $(this.dom).removeClass('test_group--collapsed');
    $(this.dom).css('height', h + 'px').css('width', w + 'px');
    this._contentWrapper.show();
    this._expandBtn.text('−').attr('aria-label', 'Collapse group').attr('title', 'Collapse');
    this.emit('InnerEvents', { type: 'group:expand', group: this });
  }

  getWidth() {
    return $(this.dom).width();
  }

  getHeight() {
    return $(this.dom).height();
  }

  emit(type, data) {
    super.emit(type, data);
    if (this._emit) {
      this._emit(type, data);
    }
  }
}

export default BaseGroup;
