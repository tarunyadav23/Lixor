import React from 'react';
import config from './customer-config.json';
import './customers.css';
export default function WhatsApp({product}){
 if(product?.badge==='Out of Stock')return <button type="button" className="lx-whatsapp lx-whatsapp-order lx-whatsapp-unavailable" disabled><span className="lx-whatsapp-order-sizer" aria-hidden="true">Order on WhatsApp</span><span className="lx-whatsapp-unavailable-label">Out of Stock</span></button>;
 const number=String(config.whatsappNumber || '').replace(/\D/g,'');
 if(!/^91[6-9]\d{9}$/.test(number))return null;
 const message=product?`Hello LIXOR, I am interested in ordering ${product.name}. Please share the price and availability.\nProduct link: https://lixorhawai.com/product/${encodeURIComponent(product.id)}`:'Hello LIXOR, I am interested in your footwear collection.';
 return <a className={'lx-whatsapp '+(product?'lx-whatsapp-order':'lx-whatsapp-header')} href={`https://wa.me/${number}?text=${encodeURIComponent(message)}`} aria-label={product?"Order on WhatsApp":"WhatsApp"} title={product?"Order on WhatsApp":"WhatsApp"} target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="#25D366" d="M12 0a12 12 0 0 0-10.4 18L0 24l6.2-1.6A12 12 0 1 0 12 0Z"/><path fill="#fff" d="M17.5 14.3c-.3-.2-1.8-.9-2.1-1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1-1.9-.8-3.3-2-4.3-3.7-.2-.3 0-.5.2-.7l.7-.8c.2-.2.2-.5.1-.7L8.8 6.7c-.2-.5-.4-.5-.7-.5h-.6c-.3 0-.6.1-.9.4-.3.4-1.1 1.1-1.1 2.7s1.1 3.1 1.3 3.4c.2.2 2.2 3.4 5.4 4.7 2.8 1.2 3.5 1 4.2.9.7-.1 1.8-.8 2.1-1.5.3-.8.3-1.4.2-1.5-.1-.2-.4-.3-.7-.5Z"/></svg>{product?'Order on WhatsApp':<span className="lx-whatsapp-label">WhatsApp</span>}</a>;
}
