// Non-overlapping top surfaces meet at shared edges to keep the platform
// material and depth stable from both the deck and the street below.
export function elevatedDecks(height){
  const finish=height===18?'steel':'ivory';
  const decks=[
    [-16,-16,12,12,'steel'],[-16,81,8,7,'steel'],[-84,81,7,8,'steel'],
    [-50.25,81,60.5,5,'steel'],[28,-16,17,10,'steel'],[-16,25,11,17,'steel'],
    [-56,-16,26,24,finish],
  ];
  for(const [start,end] of [[-84,-22],[-10,16.5],[33.5,77.5]])
    decks.push([-16,(start+end)/2,6,end-start,finish]);
  for(const [start,end] of [[-84,-69],[-43,-22],[-10,19.5],[36.5,84]])
    decks.push([(start+end)/2,-16,end-start,6,finish]);
  if(height===18)decks.push([-89.25,81,3.5,4,'steel']);
  return decks;
}
