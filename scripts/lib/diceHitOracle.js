// Browser-check oracle: recover the painted image from its CSS box, without the production SVG matrix or alpha cache.
export function createResultOracle(visual) {
    const image=visual.image, style=getComputedStyle(image), rect=image.getBoundingClientRect();
    const width=parseFloat(style.width), height=parseFloat(style.height);
    let matrix=new DOMMatrix();
    for(let node=image;node;node=node.parentElement){
        const transform=getComputedStyle(node).transform;
        if(transform!=='none')matrix=new DOMMatrix(transform).multiply(matrix);
    }
    const scale=rect.width/(Math.abs(matrix.a)*width+Math.abs(matrix.c)*height);
    const inverse=new DOMMatrix([matrix.a*scale,matrix.b*scale,matrix.c*scale,matrix.d*scale,0,0]).inverse();
    const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
    const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const fit=Math.min(width/canvas.width,height/canvas.height);
    return (x,y)=>{
        const local=new DOMPoint(x-rect.left-rect.width/2,y-rect.top-rect.height/2).matrixTransform(inverse);
        const px=Math.floor(local.x/fit+canvas.width/2),py=Math.floor(local.y/fit+canvas.height/2);
        const raster=px>=0&&py>=0&&px<canvas.width&&py<canvas.height&&pixels[(py*canvas.width+px)*4+3]>0;
        if(!visual.result.classList.contains('state-special'))return raster;
        const point={x:50+local.x/width*50,y:50+local.y/height*50};
        return raster||visual.framePath.isPointInFill(point)||visual.framePath.isPointInStroke(point);
    };
}
