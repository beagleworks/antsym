/* Integer-grid painting for the landscape, animal sprites and interface icons. */
(() => {
  'use strict';
  const round=Math.round, abs=Math.abs;
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const mix=(a,b,t)=>{const A=rgb(a),B=rgb(b);return '#'+A.map((x,i)=>round(x+(B[i]-x)*t).toString(16).padStart(2,'0')).join('');};
  function canvas(w,h) {
    const c=document.createElement('canvas');
    c.width=w; c.height=h;
    return c;
  }
  class Paint {
    constructor(c,seed=23874) {
      this.c=c;
      const g=this.g=c.getContext('2d');
      g.imageSmoothingEnabled=false;
      this.seed=seed;
    }
    rand(){return Eco.random(this);}
    int(a,b){return a+Math.floor(this.rand()*(b-a+1));}
    pick(list){return list[this.int(0,list.length-1)];}
    box(x,y,w,h,col) {
      this.g.fillStyle=col;
      this.g.fillRect(round(x),round(y),round(w),round(h));
    }
    dot(x,y,col,size=1) {this.box(x,y,size,size,col);}
    line(x1,y1,x2,y2,col,size=1) {
      x1=round(x1); y1=round(y1); x2=round(x2); y2=round(y2);
      const dx=x2-x1,dy=y2-y1,n=Math.max(abs(dx),abs(dy),1);
      for(let i=0;i<=n;i++) this.box(x1+dx*i/n,y1+dy*i/n,size,size,col);
    }
    arc(x,y,rx,ry,col,y0=-Infinity,y1=Infinity) {
      x=round(x); y=round(y); rx=Math.max(0,round(rx)); ry=Math.max(1,round(ry));
      this.g.fillStyle=col;
      for(let h=Math.max(-ry,Math.ceil(y0-y));h<=Math.min(ry,Math.floor(y1-y));h++){
        const w=round(rx*Math.sqrt(1-(h/(ry+.36))**2));
        this.g.fillRect(x-w,y+h,w*2+1,1);
      }
    }
    poly(points,col) {
      let min=Infinity,max=-Infinity;
      for(const p of points){min=Math.min(min,p[1]);max=Math.max(max,p[1]);}
      this.g.fillStyle=col;
      for(let yy=Math.ceil(min);yy<=max;yy++){
        const cut=[];
        for(let i=0;i<points.length;i++){
          const [x1,y1]=points[i], [x2,y2]=points[(i+1)%points.length];
          if ((y1<=yy&&y2>yy)||(y2<=yy&&y1>yy)) cut.push(round(x1+(x2-x1)*(yy-y1)/(y2-y1)));
        }
        cut.sort((a,b)=>a-b);
        for(let i=0;i<cut.length-1;i+=2) this.g.fillRect(cut[i],yy,cut[i+1]-cut[i]+1,1);
      }
    }
    // stamp an array of hand-authored pixel rows.
    stamp(x,y,rows,palette,scale=1,flip=false) {
      const w=Math.max(...rows.map(r=>r.length));
      for(let j=0;j<rows.length;j++) for(let i=0;i<rows[j].length;i++) {
        const color=palette[rows[j][i]];
        if (color) this.box(x+(flip?w-i-1:i)*scale,y+j*scale,scale,scale,color);
      }
    }
    paste(c,x,y,w=c.width,h=c.height,flip=false) {
      const g=this.g;
      if (flip){g.save();g.translate(round(x+w),round(y));g.scale(-1,1);g.drawImage(c,0,0,round(w),round(h));g.restore();}
      else g.drawImage(c,round(x),round(y),round(w),round(h));
    }
  }
  function paint(w,h,fn,seed) {
    const p=new Paint(canvas(w,h),seed);
    fn(p);
    return p.c;
  }
  function spr(rows,palette) {
    return paint(Math.max(...rows.map(r=>r.length)),rows.length,p=>p.stamp(0,0,rows,palette));
  }
  function outline(src,color,n=1,shadow=0) {
    const w=src.width+n*2,h=src.height+n*2+shadow;
    return paint(w,h,p=>{
      for(let y=-n;y<=n+shadow;y++) for(let x=-n;x<=n;x++)
        if(Math.abs(x)+Math.abs(y) <= n*1.5+shadow) p.paste(src,n+x,n+y);
      p.g.globalCompositeOperation='source-in';
      p.box(0,0,w,h,color);
      p.g.globalCompositeOperation='source-over';
      p.paste(src,n,n);
    });
  }
  globalThis.Pixel={canvas,paint,Paint,spr,outline,mix};
})();
