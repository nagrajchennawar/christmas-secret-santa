const amazon = (query) => `https://www.amazon.in/s?k=${encodeURIComponent(query)}&rh=p_36%3A50000-60000`;
const flipkart = (query) => `https://www.flipkart.com/search?q=${encodeURIComponent(`${query} under 600`)}`;

export const gifts = [
  {
    name: 'Ceramic coffee mug set',
    detail: 'A little everyday joy',
    price: 549,
    image: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=720&q=85',
    amazon: amazon('ceramic coffee mug gift set'),
    flipkart: flipkart('ceramic coffee mug gift set'),
    tone: 'rose',
  },
  {
    name: 'Scented candle gift box',
    detail: 'For cosy winter evenings',
    price: 599,
    image: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=720&q=85',
    amazon: amazon('scented candle gift set'),
    flipkart: flipkart('scented candle gift set'),
    tone: 'sage',
  },
  {
    name: 'Pocket journal & pen',
    detail: 'A fresh page for new ideas',
    price: 525,
    image: 'https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=720&q=85',
    amazon: amazon('journal notebook pen gift set'),
    flipkart: flipkart('journal notebook pen gift set'),
    tone: 'cream',
  },
  {
    name: 'Insulated travel tumbler',
    detail: 'Keep their favourite drink close',
    price: 579,
    image: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=720&q=85',
    amazon: amazon('insulated travel tumbler'),
    flipkart: flipkart('insulated travel tumbler'),
    tone: 'blue',
  },
  {
    name: 'Mini desk plant in ceramic pot',
    detail: 'A greener little workspace',
    price: 550,
    image: 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=720&q=85',
    amazon: amazon('small indoor desk plant ceramic pot'),
    flipkart: flipkart('small indoor desk plant ceramic pot'),
    tone: 'sage',
  },
  {
    name: 'Festive chocolate hamper',
    detail: 'A sweet way to say hooray',
    price: 599,
    image: 'https://images.unsplash.com/photo-1548907040-4d42baa06d98?auto=format&fit=crop&w=720&q=85',
    amazon: amazon('chocolate gift box hamper'),
    flipkart: flipkart('chocolate gift box hamper'),
    tone: 'rose',
  },
];
